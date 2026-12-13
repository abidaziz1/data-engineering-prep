#!/usr/bin/env python3
"""Record what real DuckDB, Python (csv, decimal, zoneinfo) and PyYAML do, for the data migration and reconciliation course.

The programs of migration/verify/project run as they are, from a scratch copy: BrewDesk, a made-up legacy order system, writes its nightly export (pipe-delimited, latin-1, German dates and numbers,
local time without an offset) with 15 kinds of planted problems and a file of changes after the export. migrate.py loads it into DuckDB from a signed mapping.yaml, in batches, with a ledger that
accounts for every source row. reconcile.py checks the result four ways against a source side that shares no code with the load. faults.py breaks the load nine ways, and matrix.py asks which check
sees which break. drift.py changes the extract four ways after the mapping was signed. cutover.py applies the change feed two ways and runs the dual run. challenge.py is the coding round. Everything is made-up data built from fixed rules. Nothing is timed.

Not recorded: AWS DMS, Azure Database Migration Service, Datastream, Fivetran, Airbyte, Qlik Replicate, GoldenGate, Debezium, data-diff, a real Oracle, SQL Server or mainframe source, and a real cloud
warehouse. The lessons say which is which.

Usage:   python migration/verify/capture_migration.py [--out migration/js/real.js]      (run with an interpreter that has duckdb and PyYAML)
Needs:   pip install -r migration/verify/requirements.txt. No server, no Docker, no network after the install.
"""
import argparse
import datetime
import importlib.metadata as md
import pathlib
import re
import shutil
import sys
import tempfile
from decimal import Decimal

HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
sys.dont_write_bytecode = True
import qlib                                       # noqa: E402
from qlib import R, T, PROJECT, num, parts, one  # noqa: E402

ap = argparse.ArgumentParser()
ap.add_argument('--out', default=str(HERE.parent / 'js' / 'real.js'))
args = ap.parse_args()

for f in sorted(list(PROJECT.glob('*.py')) + list(PROJECT.glob('*.yaml'))):
    R['files'][f.name] = f.read_text()

import duckdb                                     # noqa: E402

work = pathlib.Path(tempfile.mkdtemp(prefix='migration-record-'))
for f in list(PROJECT.glob('*.py')) + list(PROJECT.glob('*.yaml')):
    shutil.copy(f, work / f.name)
qlib.WORK = work
OUT = work / 'out'

V = {p: md.version(p) for p in ('duckdb', 'PyYAML', 'tzdata')}
R['meta'].update({'duckdb': V['duckdb'], 'pyyaml': V['PyYAML'], 'tzdata': V['tzdata'], 'python': '%d.%d.%d' % sys.version_info[:3], 'recorded_on': datetime.date.today().isoformat(),
                  'note': 'Recorded by migration/verify/capture_migration.py. No cloud migration service, no change data capture tool and no real legacy database was used.'})
T('tool.versions', 'python --version\nPython %s\n\npip list | grep -E "duckdb|PyYAML|tzdata"\n%s' % (R['meta']['python'], '\n'.join('%s %s' % (k, v) for k, v in V.items())))


def run(name, key, *a, ok=(0,)):
    rc, out = qlib.program(name, *a)
    assert rc in ok, '%s failed with %d: %s' % (name, rc, out[-900:])
    T(key, 'python ' + ' '.join((name,) + a) + '\n' + out)
    return out, rc


def num2(x):
    return qlib.num(x)


# ---- the legacy system and its files ----------------------------------------------------------------------------------------------------------------------
out, _ = run('legacy.py', 'legacy.run')
planted = {m.group(1): int(m.group(2)) for m in re.finditer(r'^planted: (\S+) \| (\d+)$', out, re.M)}
rows = one(out, r'^files: customers\.dat (\d+) rows \| orders\.dat (\d+) rows \| order_lines\.dat (\d+) rows \| changes\.dat (\d+) events', int)
R['counts']['legacy'] = {'customers': rows[0], 'orders_rows': rows[1], 'lines': rows[2], 'changes': rows[3], 'planted': planted, 'kinds': len(planted), 'defects': sum(planted.values())}
assert len(planted) == 15

ex = OUT / 'extract'
latin = lambda p: p.read_bytes().decode('latin-1')            # noqa: E731
R['text']['extract.control'] = latin(ex / 'control.txt').strip('\n')
for name in ('customers', 'orders', 'order_lines'):
    R['text']['extract.%s.head' % name] = '\n'.join(latin(ex / (name + '.dat')).split('\n')[:4])
orders_text = latin(ex / 'orders.dat')
R['text']['extract.orders.quoted'] = '\n'.join(re.findall(r'^[^\n]*"Hafer\|Soja"[^\n]*$', orders_text, re.M)[:1] + re.findall(r'^[^\n]*"Zeile 1\nZeile 2"[^\n]*$', orders_text, re.M)[:1])
assert 'Hafer|Soja' in R['text']['extract.orders.quoted'] and 'Zeile 2' in R['text']['extract.orders.quoted']
R['counts']['extract'] = {'orders_bytes': len((ex / 'orders.dat').read_bytes()), 'lines_bytes': len((ex / 'order_lines.dat').read_bytes()), 'customers_bytes': len((ex / 'customers.dat').read_bytes()), 'physical_lines': len(orders_text.splitlines()), 'files': sorted(p.name for p in ex.iterdir()), 'run1_files': sorted(p.name for p in (OUT / 'extract_run1').iterdir()),
                          'report_days': len((OUT / 'report_legacy.txt').read_text().splitlines()) - 1}
R['text']['legacy.report'] = (OUT / 'report_legacy.txt').read_text().strip('\n')

# ---- the control file: a cut-off first export, then the right one ----------------------------------------------------------------------------------------
out, rc1 = run('migrate.py', 'check.run1', '--extract', 'out/extract_run1', ok=(2,))
m = re.search(r'extract check: orders\.dat \| rows (\d+) of (\d+) \| header ok \| sum_total ([\d.]+) of ([\d.]+) \| the last line has (\d+) of (\d+) fields', out)
assert m, out
R['counts']['check'] = {'rows_got': int(m.group(1)), 'rows_want': int(m.group(2)), 'sum_got': m.group(3), 'sum_want': m.group(4), 'fields_got': int(m.group(5)), 'fields_want': int(m.group(6)), 'exit': rc1, 'rejected_files': one(out, r'extract rejected: (\d+) file')}
out, rc2 = run('migrate.py', 'check.run2', '--extract', 'out/extract', '--check-only')
assert 'extract accepted' in out
R['counts']['check']['exit_ok'] = rc2

# a column that BrewDesk added after the mapping was signed
drift = OUT / 'extract_drift'
shutil.copytree(ex, drift)
cust = latin(drift / 'customers.dat').split('\n')
cust = [cust[0] + '|LOYALTY'] + [l + '|0' for l in cust[1:] if l]
(drift / 'customers.dat').write_bytes(('\n'.join(cust) + '\n').encode('latin-1'))
out, rc = run('migrate.py', 'check.drift', '--extract', 'out/extract_drift', '--check-only', ok=(2,))
assert 'header differs' in out
R['counts']['check']['drift_exit'] = rc

# ---- what a default reading does to the extract ---------------------------------------------------------------------------------------------------------
out, _ = run('traps.py', 'traps.run')
t = {}
for p in parts(out, 'trap'):
    t[p[0]] = p
hr = parts(out, 'hour')
trap = {}
d = [p for p in parts(out, 'trap') if p[0] == 'read_csv with the defaults']
trap['default_error'] = {p[1]: ' | '.join(p[2:]) for p in d}
ie = {p[1]: p for p in parts(out, 'trap') if p[0] == 'read_csv with ignore_errors'}
trap['ignore_errors'] = {k: {'rows': num(v[2]), 'on_file': num(v[3]), 'table': num(v[4]), 'gone': num(v[5])} for k, v in ie.items()}
lat = {p[1]: num(p[2]) for p in parts(out, 'trap') if p[0] == 'read_csv with encoding latin-1'}
trap['latin1'] = lat
sp = t['split on the pipe']
trap['split_lines'] = {'bad': num(sp[1]), 'of': one(sp[1], r'of (\d+) lines')}
dm = t['day and month']
trap['day_le_12'] = one(dm[1], r'^(\d+) of'), one(dm[1], r'of (\d+) order times')
trap['day_le_12'] = {'n': trap['day_le_12'][0], 'of': trap['day_le_12'][1], 'swapped': num(dm[2])}
ts = [p for p in parts(out, 'trap') if p[0] == 'strptime with the month first']
trap['strptime_error'] = ts[0][1]
trap['strptime_silent'] = {'text': ts[1][1].split(' reads as ')[0], 'reads': one(ts[1][1], r'reads as (\S+),', str)}
trap['try_strptime_null'] = one(t['try_strptime with the month first'][1], r'^(\d+) of')
sent = t['a date that means nothing']
trap['sentinel'] = {'n': num(sent[1]), 'error': sent[2].replace('strptime says: ', '')}
dc = t['the decimal comma']
trap['decimal'] = {'with_separator': num(dc[1]), 'of': one(dc[1], r'of (\d+) totals'), 'example': one(dc[1], r'for example (\S+)', str), 'nulls': num(dc[2]), 'wrong': num(dc[3]), 'example_reads': one(dc[3], r', \S+ reads as (\S+) and', str), 'cents_reads': one(dc[3], r'12,50 reads as (\S+)$', str)}
pad = t['padding']
trap['padding'] = {'raw': num(pad[1]), 'trimmed': num(pad[2])}
kw = t['a key written two ways']
trap['key_text'] = {'text': num(kw[1]), 'numbers': one(kw[1], r'as numbers (\d+)'), 'rows': one(kw[1], r'\(of (\d+) rows\)')}
em = t['empty is not NULL']
trap['empty'] = {'blank': num(em[1]), 'na': one(em[1], r'and (\d+) have the text'), 'count_email': one(em[2], r'says (\d+) customers have an email'), 'true': one(em[2], r', and (\d+) do')}
lib = t['two libraries and one hour']
trap['two_libraries'] = {'fold0': one(lib[2], r'fold=0 says (\S+) UTC', str), 'fold1': one(lib[2], r'fold=1 says (\S+) UTC', str), 'duckdb': one(lib[3], r'DuckDB says (\S+) UTC', str)}
hh = t['the hour in the extract']
trap['hour'] = {'orders': num(hh[1]), 'duckdb_wrong': one(hh[2], r'gets (\d+) of them'), 'python_wrong': one(hh[3], r'gets (\d+) wrong')}
R['counts']['traps'] = trap
R['tables']['traps.hour'] = {'cols': ['order', 'local', 'duckdb', 'python_fold0', 'really'], 'rows': [[int(p[0]), p[1].replace('local ', ''), p[2].replace('DuckDB ', ''), p[3].replace('Python fold=0 ', ''), p[4].replace('BrewDesk really wrote it at ', '').replace(' UTC', '')] for p in hr]}
assert len(hr) == 6 and trap['hour'] == {'orders': 6, 'duckdb_wrong': 3, 'python_wrong': 3}

# ---- the load ---------------------------------------------------------------------------------------------------------------------------------------------
out, _ = run('migrate.py', 'migrate.run', '--extract', 'out/extract')
batches = [[int(m.group(1)), m.group(2)] + [int(x) for x in m.groups()[2:]] for m in re.finditer(r'^batch (\d+) \| (\w+) \| read (\d+) \| loaded (\d+) \| duplicate (\d+) \| filtered (\d+) \| rejected (\d+)$', out, re.M)]
R['tables']['load.batches'] = {'cols': ['batch', 'table', 'read', 'loaded', 'duplicate', 'filtered', 'rejected'], 'rows': batches}
tot = {m.group(1): {'read': int(m.group(2)), 'loaded': int(m.group(3)), 'duplicate': int(m.group(4)), 'filtered': int(m.group(5)), 'rejected': int(m.group(6)), 'accounted': m.group(7)} for m in re.finditer(r'^total \| (\w+) \| read (\d+) \| loaded (\d+) \| duplicate (\d+) \| filtered (\d+) \| rejected (\d+) \| accounted for (\w+)$', out, re.M)}
assert set(tot) == {'customers', 'orders', 'order_lines'} and all(v['accounted'] == 'yes' for v in tot.values())
R['counts']['load'] = tot
R['tables']['load.left_out'] = {'cols': ['table', 'reason', 'rows'], 'rows': [[a, b, int(c)] for a, b, c in re.findall(r'^left out \| (\w+) \| (.+) \| (\d+)$', out, re.M)]}
assert len(R['tables']['load.left_out']['rows']) == 8
out, _ = run('migrate.py', 'migrate.sql', '--show-sql', 'orders')
con = duckdb.connect(str(OUT / 'target.duckdb'), read_only=True)
R['counts']['target'] = {'orders': con.execute('SELECT count(*) FROM orders').fetchone()[0], 'customers': con.execute('SELECT count(*) FROM customer').fetchone()[0], 'lines': con.execute('SELECT count(*) FROM order_line').fetchone()[0],
                         'sum_total': str(con.execute('SELECT sum(total) FROM orders').fetchone()[0]), 'first': str(con.execute('SELECT min(ordered_at) FROM orders').fetchone()[0]), 'last': str(con.execute('SELECT max(ordered_at) FROM orders').fetchone()[0]),
                         'null_email': con.execute('SELECT count(*) FROM customer WHERE email IS NULL').fetchone()[0], 'null_created': con.execute('SELECT count(*) FROM customer WHERE created_on IS NULL').fetchone()[0],
                         'mismatch_lines': con.execute('SELECT count(*) FROM orders o JOIN (SELECT order_id, sum(qty * unit_price) s FROM order_line GROUP BY 1) l USING (order_id) WHERE o.total <> l.s').fetchone()[0]}
hour = con.execute("SELECT order_id, strftime(ordered_at, '%H:%M:%S') FROM orders WHERE ordered_at >= TIMESTAMP '2025-10-26 00:00:00' AND ordered_at < TIMESTAMP '2025-10-26 02:00:00' AND order_id BETWEEN 101813 AND 101818 ORDER BY 1").fetchall()
R['counts']['target']['hour'] = [[a, b] for a, b in hour]
# the orders whose total is not the sum of their lines: a line that the load rejected (the ledger says so), or a file that already differs
lost = {r[0] for r in con.execute("SELECT DISTINCT src_key FROM migration_ledger WHERE tbl = 'order_lines' AND disposition = 'rejected' AND reason = 'cannot read qty'").fetchall()}
mm = con.execute('SELECT o.order_id, o.total, l.s FROM orders o JOIN (SELECT order_id, sum(qty * unit_price) s FROM order_line GROUP BY 1) l USING (order_id) WHERE o.total <> l.s ORDER BY 1').fetchall()
qty = {a: (b, c) for a, b, c in con.execute('SELECT TRY_CAST(ORD_NO AS INTEGER), QTY, PRICE FROM land_order_lines WHERE TRY_CAST(QTY AS INTEGER) IS NULL').fetchall()}
R['tables']['target.mismatch'] = {'cols': ['order', 'total', 'sum of its lines', 'difference', 'why', 'quantity of the rejected line', 'price of the rejected line'],
                                  'rows': [[a, str(b), str(c), str(b - c), 'a line was rejected' if a in lost else 'the file differs', (qty[a][0] or 'empty') if a in lost else '-',
                                            str(Decimal(qty[a][1].replace('.', '').replace(',', '.'))) if a in lost else '-'] for a, b, c in mm]}
assert len(mm) == R['counts']['target']['mismatch_lines'] == 22 and sum(1 for r in mm if r[0] in lost) == len(lost) == 8 and set(qty) == lost

# three orders on their way through the load: the text as BrewDesk wrote it, the typed row with its flags, and the ledger
sys.path.insert(0, str(work))
import migrate                                                    # noqa: E402  (the program of the course, from the scratch copy)
spec = migrate.load_spec(work / 'mapping.yaml')
journey = (100001, 100136, 100013)
inlist = ', '.join(str(i) for i in journey)
ocols = ['ORD_NO', 'CUST_NO', 'STORE', 'ORD_TS', 'STATUS', 'TOTAL', 'NOTE', 'UPD_TS', 'DEL']
R['tables']['load.journey.landed'] = {'cols': ocols, 'rows': [list(r) for r in con.execute('SELECT %s FROM land_orders WHERE TRY_CAST(ORD_NO AS INTEGER) IN (%s) ORDER BY TRY_CAST(ORD_NO AS INTEGER)' % (', '.join(ocols), inlist)).fetchall()]}
cn = [c['name'] for c in spec['tables']['orders']['columns']]
typed = migrate.typed_sql(spec, spec['tables']['orders'], 'orders', migrate.batch_expr(spec, 'orders'))
trows = con.execute('SELECT %s, %s FROM (%s) WHERE src_key IN (%s) ORDER BY src_key' % (', '.join(cn), ', '.join('bad_' + c for c in cn), typed, inlist)).fetchall()
R['tables']['load.journey.typed'] = {'cols': cn + ['columns that could not be read'],
                                     'rows': [[('NULL' if v is None else str(v)) for v in r[:len(cn)]] + [', '.join(c for c, bad in zip(cn, r[len(cn):]) if bad) or 'none'] for r in trows]}
R['tables']['load.journey.ledger'] = {'cols': ['table', 'row in the file', 'order', 'batch', 'what happened', 'reason'],
                                      'rows': [[a, int(b), int(c), int(d), e, f or '-'] for a, b, c, d, e, f in con.execute(
                                          "SELECT tbl, src_row, src_key, batch, disposition, reason FROM migration_ledger WHERE tbl IN ('orders', 'order_lines') AND src_key IN (%s) ORDER BY src_key, CASE tbl WHEN 'orders' THEN 0 ELSE 1 END, src_row" % inlist).fetchall()]}
assert len(R['tables']['load.journey.landed']['rows']) == 3 and len(R['tables']['load.journey.typed']['rows']) == 3 and R['tables']['load.journey.typed']['rows'][0][-1] == 'none'

# the 11 order numbers that BrewDesk wrote twice: which row came first, what differs, and which row the load kept
dr = con.execute("""SELECT l.src_key, l.src_row, l.disposition, o.CUST_NO, o.STORE, o.ORD_TS, o.STATUS, o.TOTAL, o.NOTE, o.UPD_TS, o.DEL
                    FROM migration_ledger l JOIN land_orders o USING (src_row)
                    WHERE l.tbl = 'orders' AND l.src_key IN (SELECT src_key FROM migration_ledger WHERE tbl = 'orders' AND disposition = 'duplicate')
                    ORDER BY l.src_key, l.src_row""").fetchall()
by = {}
for r in dr:
    by.setdefault(r[0], []).append(r)
dups = []
for k, (a, b) in sorted(by.items()):
    assert len(by[k]) == 2 and a[2] == 'duplicate' and b[2] == 'loaded', k
    diff = Decimal(a[7].replace('.', '').replace(',', '.')) - Decimal(b[7].replace('.', '').replace(',', '.'))
    dups.append([int(k), int(a[1]), int(b[1]), a[6], b[6], a[7], b[7], a[9], b[9], 'identical' if a[3:] == b[3:] else 'different', str(diff)])
R['tables']['load.duplicates'] = {'cols': ['order', 'first row', 'second row', 'status first', 'status second', 'total first', 'total second', 'changed at first', 'changed at second', 'the two rows are', 'first total minus second'], 'rows': dups}
assert len(dups) == 11 and sum(1 for d in dups if d[9] == 'identical') == 6
con.close()

# ---- restart: three ways to run the same load twice -----------------------------------------------------------------------------------------------------
states = []


def tables(db):
    c = duckdb.connect(str(OUT / db), read_only=True)
    r = {'orders': c.execute('SELECT count(*) FROM orders').fetchone()[0], 'orders_distinct': c.execute('SELECT count(DISTINCT order_id) FROM orders').fetchone()[0], 'lines': c.execute('SELECT count(*) FROM order_line').fetchone()[0],
         'customers': c.execute('SELECT count(*) FROM customer').fetchone()[0], 'customers_distinct': c.execute('SELECT count(DISTINCT customer_id) FROM customer').fetchone()[0]}
    c.close()
    return r


for label, mode, again in (('append', 'append', []), ('replace', 'replace', []), ('resume', 'replace', ['--resume'])):
    db = 'out/restart_%s.duckdb' % label
    o1, r1 = run('migrate.py', 'restart.%s.fail' % label, '--extract', 'out/extract', '--db', db, '--mode', mode, '--fail-at', '4', ok=(1,))
    a = tables(db.replace('out/', ''))
    o2, r2 = run('migrate.py', 'restart.%s.rerun' % label, '--extract', 'out/extract', '--db', db, '--mode', mode, *again)
    b = tables(db.replace('out/', ''))
    states.append([label, a['orders'], a['lines'], b['orders'], b['orders_distinct'], b['lines'], b['customers'], b['customers_distinct']])
    R['text']['restart.%s.fail.tail' % label] = '\n'.join(o1.split('\n')[-3:])
R['tables']['restart.states'] = {'cols': ['run', 'orders after the failure', 'lines after the failure', 'orders after the rerun', 'different orders', 'lines after the rerun', 'customers', 'different customers'], 'rows': states}
assert states[0][3] == 4872 and states[1][3] == 2924 and states[2][3] == 2924

# ---- reconciliation ---------------------------------------------------------------------------------------------------------------------------------------
out, _ = run('reconcile.py', 'reconcile.run')
R['counts']['reconcile'] = {'read': {a: int(b) for a, b in re.findall(r'(\w+) (\d+) rows', re.search(r'^source: .*rows$', out, re.M).group(0))},
                            'belong': one(out, r'^source: (\d+) customers, (\d+) orders and (\d+) order lines belong', int)}
R['tables']['reconcile.counts'] = {'cols': ['table', 'file', 'table', 'difference', 'duplicate', 'filtered', 'rejected', 'unexplained'],
                                   'rows': [[p[0], num(p[1]), num(p[2]), num(p[3]), one(p[4], r'duplicate (\d+)'), one(p[4], r'filtered (\d+)'), one(p[4], r'rejected (\d+)'), num(p[5])] for p in parts(out, 'counts')]}
R['tables']['reconcile.totals'] = {'cols': ['table', 'what', 'files', 'table', 'verdict'], 'rows': [[p[0], p[1], p[2].replace('files ', ''), p[3].replace('table ', ''), p[4]] for p in parts(out, 'totals')]}
R['tables']['reconcile.groups'] = {'cols': ['grouping', 'groups', 'differ'], 'rows': [[p[0].replace('per ', ''), num(p[1]), num(p[2])] for p in parts(out, 'groups')]}
R['tables']['reconcile.hashes'] = {'cols': ['table', 'rows', 'missing', 'changed', 'extra'], 'rows': [[p[0], num(p[1]), num(p[2]), num(p[3]), num(p[4])] for p in parts(out, 'hashes')]}
R['tables']['reconcile.bucket'] = {'cols': ['changed', 'found', 'queries', 'rows pulled', 'of'], 'rows': [[num(p[0]), num(p[1]), num(p[3]), num(p[4]), one(p[4], r'of (\d+)')] for p in parts(out, 'bucket diff')]}
R['tables']['reconcile.false_alarms'] = {'cols': ['what', 'rows that differ', 'rows compared'], 'rows': [[p[0], num(p[1]), one(p[1], r'of (\d+) rows')] for p in parts(out, 'false alarms')]}
assert all(p[2] == 'all of them' for p in parts(out, 'bucket diff'))
assert all(x.endswith('no difference') for x in re.findall(r'^check: .*$', out, re.M))

# ---- the nine bad targets ---------------------------------------------------------------------------------------------------------------------------------
out, _ = run('faults.py', 'faults.run')
R['tables']['faults.targets'] = {'cols': ['target', 'orders', 'customers', 'order_lines', 'rows not in the good target', 'rows only in the good target'],
                                 'rows': [[p[0], num(p[1]), num(p[2]), num(p[3]), num(p[4]), num(p[5])] for p in parts(out, 'target')]}
R['tables']['faults.by_table'] = {'cols': ['target', 'customers changed', 'orders changed', 'order lines changed', 'customers gone', 'orders gone', 'order lines gone'],
                                  'rows': [[p[0]] + [int(x) for x in re.findall(r'\d+', p[1] + ' ' + p[2])] for p in parts(out, 'by table')]}
assert len(R['tables']['faults.by_table']['rows']) == 10 and all(len(r) == 7 for r in R['tables']['faults.by_table']['rows'])
out, _ = run('matrix.py', 'matrix.run')
R['tables']['matrix'] = {'cols': ['fault', 'counts', 'totals', 'groups', 'hashes reusing the mapping', 'hashes from the files'],
                         'rows': [[p[0]] + [num(x) for x in p[1:]] for p in parts(out, 'matrix')]}
R['tables']['matrix.findings'] = {'cols': ['fault', 'check', 'finding'], 'rows': [p[:3] for p in parts(out, 'finding')]}
sm = parts(out, 'summary')[0]
R['counts']['matrix'] = {'summary': {re.sub(r' \d+ of 9$', '', x): num(re.search(r'(\d+) of 9$', x).group(1)) for x in sm}}
assert R['counts']['matrix']['summary'] == {'counts': 2, 'totals': 7, 'groups': 7, 'hashes reusing the mapping': 3, 'hashes from the files': 9}, R['counts']['matrix']

# ---- drift: BrewDesk changes the extract after the mapping was signed ----------------------------------------------------------------------------------------
out, _ = run('drift.py', 'drift.run')
dr = parts(out, 'result')
assert [p[0] for p in dr] == ['unchanged', 'column', 'rename', 'point', 'iso'], dr
R['tables']['drift'] = {'cols': ['key', 'change', 'extract check', 'what the check says', 'load anyway', 'exit code', 'customers', 'orders', 'order lines', 'sum of the totals', 'rows that differ', 'rows missing', 'worst batch rejects (%)', 'first batch above the limit', 'most common reason for a rejected order', 'orders rejected for it'],
                        'rows': [[p[0], p[1], p[2], p[3], p[4], int(p[5]), int(p[6]), int(p[7]), int(p[8]), p[9], int(p[10]), int(p[11]), p[12] if p[12] == '-' else float(p[12]), p[13] if p[13] == '-' else int(p[13]), p[14], int(p[15])] for p in dr]}
R['counts']['drift'] = {'limit': one(out, r'limit of ([\d.]+)%', float)}
R['text']['drift.iso.head'] = '\n'.join(latin(OUT / 'drift_iso' / 'orders.dat').split('\n')[:3])
R['text']['drift.rename.head'] = '\n'.join(latin(OUT / 'drift_rename' / 'orders.dat').split('\n')[:1])
R['text']['drift.point.head'] = '\n'.join(latin(OUT / 'drift_point' / 'orders.dat').split('\n')[:3])
assert [r[2] for r in R['tables']['drift']['rows']] == ['accepted', 'rejected', 'rejected', 'rejected', 'accepted'], R['tables']['drift']

# ---- cutover ----------------------------------------------------------------------------------------------------------------------------------------------
out, _ = run('cutover.py', 'cutover.run')
ch = re.search(r'^changes: (\d+) rows in the file \| (\d+) different events \| (\d+) inserts, (\d+) updates, (\d+) deletes \| (\d+) rows arrive after a row with a higher sequence number \| (\d+) sent twice', out, re.M)
nv = re.search(r'^naive: (\d+) updates found no row to change \| (\d+) inserts met an order with the same number', out, re.M)


def after(tag, name):
    m = re.search(r'^%s: %s \| orders (\d+) of (\d+) \| missing (\d+) \| extra (\d+) \| a number twice (\d+) \| wrong status (\d+) \| wrong total (\d+)$' % (tag, re.escape(name)), out, re.M)
    assert m, (tag, name)
    k = [int(x) for x in m.groups()]
    return {'orders': k[0], 'want': k[1], 'missing': k[2], 'extra': k[3], 'twice': k[4], 'status': k[5], 'total': k[6], 'differences': k[2] + k[3] + k[4] + k[5] + k[6]}


R['counts']['cutover'] = {'rows': int(ch.group(1)), 'events': int(ch.group(2)), 'inserts': int(ch.group(3)), 'updates': int(ch.group(4)), 'deletes': int(ch.group(5)), 'out_of_order': int(ch.group(6)), 'replayed': int(ch.group(7)),
                          'late_inserts': one(out, r'^changes: (\d+) inserts arrive after a later change'), 'naive_lost': int(nv.group(1)), 'naive_hit': int(nv.group(2)), 'naive': after('naive', 'after the last event'),
                          'final': after('ordered', 'final'), 'reversed': after('ordered', 'rounds run in the order 3, 1, 2'), 'watermarks': one(out, r'^ordered: the watermark table holds (\d+) orders, (\d+) of them deleted', int),
                          'unguarded': {'123': after('unguarded', 'rounds run in the order 1, 2, 3'), '312': after('unguarded', 'rounds run in the order 3, 1, 2')}}
rounds = []
for i in (1, 2, 3):
    m = re.search(r'^ordered: round %d \| file rows (\d+) to (\d+) \| newest event of (\d+) orders \| left alone because a newer one was applied (\d+) \| inserted (\d+), updated (\d+), deleted (\d+)$' % i, out, re.M)
    a = after('ordered', 'after round %d' % i)
    rounds.append([i, int(m.group(1)), int(m.group(2)), int(m.group(3)), int(m.group(5)), int(m.group(6)), int(m.group(7)), a['differences']])
R['tables']['cutover.rounds'] = {'cols': ['round', 'first row', 'last row', 'orders with an event', 'inserted', 'updated', 'deleted', 'orders still different from BrewDesk'], 'rows': rounds}
rev = []
for k in (3, 1, 2):
    m = re.search(r'^ordered: round %d, run in the order 3, 1, 2 \| newest event of (\d+) orders \| left alone because a newer one was applied (\d+) \| inserted (\d+), updated (\d+), deleted (\d+)$' % k, out, re.M)
    rev.append([k] + [int(x) for x in m.groups()])
R['tables']['cutover.reversed'] = {'cols': ['round', 'orders with an event', 'left alone', 'inserted', 'updated', 'deleted'], 'rows': rev}
R['counts']['cutover']['again'] = [one(out, r'^ordered: round 3 again \| inserted (\d+), updated (\d+), deleted (\d+) \| left alone (\d+) of (\d+)', int), one(out, r'^ordered: the whole file again \| inserted (\d+), updated (\d+), deleted (\d+) \| left alone (\d+) of (\d+)', int)]
dual = [[p[0], num(p[1]), p[1].split(' orders ')[1], num(p[2]), p[2].split(' orders ')[1], num(p[3]), p[3].split(' orders ')[1], p[4], p[5]] for p in parts(out, 'dual run') if re.match(r'\d{4}-', p[0])]
R['tables']['cutover.dual'] = {'cols': ['day', 'BrewDesk orders', 'BrewDesk revenue', 'UTC day orders', 'UTC day revenue', 'Berlin day orders', 'Berlin day revenue', 'UTC verdict', 'Berlin verdict'],
                               'rows': [[d[0], d[1], d[2], d[3], d[4], d[5], d[6], d[7], d[8]] for d in dual]}
R['counts']['cutover']['dual'] = one(out, r'^dual run: (\d+) of (\d+) days differ by UTC day, (\d+) by Berlin day', int)
assert R['counts']['cutover']['final']['differences'] == 0 and R['counts']['cutover']['reversed']['differences'] == 0 and R['counts']['cutover']['naive']['differences'] > 0

# ---- the coding round -------------------------------------------------------------------------------------------------------------------------------------
out, _ = run('challenge.py', 'challenge.run')
R['tables']['challenge.checks'] = {'cols': ['what', 'result'], 'rows': [[p[0], p[1]] for p in parts(out, 'check')]}
R['tables']['challenge.controls'] = {'cols': ['solution', 'result'], 'rows': [[p[0], ' | '.join(p[1:])] for p in parts(out, 'control')]}
R['counts']['challenge'] = {'source': one(out, r'^data: (\d+) rows in the source, (\d+) rows in the target, (\d+) problems', int)[0], 'target': one(out, r'^data: (\d+) rows in the source, (\d+) rows in the target, (\d+) problems', int)[1],
                            'problems': one(out, r'^data: (\d+) rows in the source, (\d+) rows in the target, (\d+) problems', int)[2], 'result': re.search(r'^result: (.*)$', out, re.M).group(1)}
assert all(r[1] == 'pass' for r in R['tables']['challenge.checks']['rows']) and all(r[1].startswith('FAIL') for r in R['tables']['challenge.controls']['rows']) and len(R['tables']['challenge.controls']['rows']) == 4

qlib.write_real(args.out)
shutil.rmtree(work, ignore_errors=True)
print('wrote', args.out, '| text', len(R['text']), '| tables', len(R['tables']), '| counts', len(R['counts']), '| files', len(R['files']))
