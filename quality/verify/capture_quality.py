#!/usr/bin/env python3
"""Record what real DuckDB, jsonschema, sqlglot and the OpenLineage client do, for the data quality and governance course.

The programs of quality/verify/project run as they are, from their own folder: the six dimensions of data quality on a made-up Brewline order feed with 283 defects put in on purpose,
a gate with nine rules, a quarantine table and a circuit breaker, a volume check, a freshness check, a drift check (PSI) and a test of the checks themselves, a data contract in YAML that
becomes a JSON Schema, thirteen changes of that contract, column lineage from six SQL models with sqlglot and an OpenLineage event, and privacy: tokens, k-anonymity, erasure and a masking view.
Everything is made-up Brewline data built from fixed rules. Nothing is timed.

Not recorded: Great Expectations, Soda, dbt tests, Monte Carlo, DataHub, OpenMetadata, Unity Catalog, Collibra, Snowflake or BigQuery masking policies and row access policies, a real schema registry,
a real OpenLineage server (Marquez), and a real erasure across backups. The lessons say which is which.

Usage:   python quality/verify/capture_quality.py [--out quality/js/real.js]      (run with an interpreter that has duckdb, jsonschema, sqlglot, pyyaml and openlineage-python)
Needs:   pip install -r quality/verify/requirements.txt. No server, no Docker, no network after the install.
"""
import argparse
import datetime
import importlib.metadata as md
import re
import sys
import pathlib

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
for f in sorted((PROJECT / 'models').glob('*.sql')):
    R['files']['models/' + f.name] = f.read_text()

import duckdb                                     # noqa: E402

V = {p: md.version(p) for p in ('duckdb', 'jsonschema', 'sqlglot', 'PyYAML', 'openlineage-python')}
R['meta'].update({'duckdb': V['duckdb'], 'jsonschema': V['jsonschema'], 'sqlglot': V['sqlglot'], 'pyyaml': V['PyYAML'], 'openlineage': V['openlineage-python'],
                  'python': '%d.%d.%d' % sys.version_info[:3], 'recorded_on': datetime.date.today().isoformat(),
                  'note': 'Recorded by quality/verify/capture_quality.py. Great Expectations, Soda, dbt, a data catalog, a schema registry and a warehouse masking policy were not used.'})
T('tool.versions', 'python --version\nPython %s\n\npip list | grep -E "duckdb|jsonschema|sqlglot|PyYAML|openlineage"\n%s' % (R['meta']['python'], '\n'.join('%s %s' % (k, v) for k, v in V.items())))


def run(name, key):
    rc, out = qlib.program(name)
    assert rc == 0, '%s failed: %s' % (name, out[-900:])
    T(key, 'python ' + name + '\n' + out)
    return out


def table(out, prefix, cols, skip=0, fix=None):
    rows = []
    for p in parts(out, prefix):
        rows.append(fix(p) if fix else p)
    return {'cols': cols, 'rows': rows}


# ---- the feed ---------------------------------------------------------------------------------------------------------------------------------------------
out = run('brewfeed.py', 'feed.run')
truth = {m.group(1): int(m.group(2)) for m in re.finditer(r'^truth: (\S+) (\d+)$', out, re.M)}
R['counts']['feed'] = {
    'rows': one(out, r'^raw_orders: (\d+) rows'), 'distinct': one(out, r'^raw_orders: \d+ rows, (\d+) distinct'), 'columns': re.search(r'columns: (.*)$', out, re.M).group(1).split(', '),
    'payments': one(out, r'^raw_payments: (\d+) rows'), 'days': one(out, r'^days in the feed: (\d+) of 90'), 'lost_day': re.search(r'never delivered (\S+):', out).group(1), 'lost_orders': one(out, r'never delivered \S+: (\d+) orders'),
    'clean': one(out, r'^the clean part of the feed: (\d+) orders'), 'truth': truth, 'defects': sum(truth.values()), 'kinds': len(truth),
    'loaded_at': re.search(r'^loaded at (.+), the clock', out, re.M).group(1), 'now': re.search(r'the clock of the checks is (.+)$', out, re.M).group(1)}
assert R['counts']['feed']['kinds'] == 13 and R['counts']['feed']['defects'] == 283

# ---- mission 1: the six dimensions ------------------------------------------------------------------------------------------------------------------------
out = run('profile.py', 'profile.run')
R['tables']['profile.checks'] = table(out, 'check', ['dimension', 'check', 'failing', 'injected', 'found', 'also_wrong', 'false_alarms'], fix=lambda p: [p[0], p[1]] + [num(x) for x in p[2:]])
R['tables']['profile.freshness'] = {'cols': ['feed', 'lag_hours', 'sla_hours', 'verdict'], 'rows': [[m.group(1), float(m.group(2)), int(m.group(3)), m.group(4)] for m in re.finditer(r'^freshness: (\S+) feed loaded ([\d.]+) hours ago, SLA (\d+) hours: (.+)$', out, re.M)]}
R['counts']['profile'] = {
    'rows': one(out, r'^feed: (\d+) rows'), 'distinct': one(out, r'^feed: \d+ rows, (\d+) distinct'), 'first': re.search(r'placed from (\S+) to', out).group(1), 'last': re.search(r'placed from \S+ to (\S+)', out).group(1),
    'not_in': one(out, r'^trap: status NOT IN \(\.\.\.\) finds (\d+) rows'), 'not_in_null': one(out, r'and (\d+) once the NULL statuses are counted'),
    'count_star': one(out, r'^trap: count\(\*\) is (\d+)'), 'count_email': one(out, r'count\(email\) is (\d+)'), 'count_distinct': one(out, r'count\(DISTINCT order_id\) is (\d+)'),
    'group_days': one(out, r'GROUP BY day returns (\d+) days'), 'calendar_gaps': one(out, r'the calendar join found (\d+)'), 'unit_change': one(out, r'^trap: the amounts of (\d+) web orders'),
    'defects': one(out, r'^summary: (\d+) defects of 13 kinds')}
assert len(R['tables']['profile.checks']['rows']) == 12 and all(r[6] == 0 for r in R['tables']['profile.checks']['rows']) and all(r[4] == r[3] for r in R['tables']['profile.checks']['rows'])

# ---- mission 2: checks in a pipeline ------------------------------------------------------------------------------------------------------------------------
out = run('gate.py', 'gate.run')
R['tables']['gate.rules'] = {'cols': ['rule', 'severity', 'failing', 'share'], 'rows': [[p[0], p[1], num(p[2]), p[3].split()[-1]] for p in parts(out, 'rule')]}
R['tables']['gate.reasons'] = {'cols': ['reasons', 'rows'], 'rows': [[p[0], num(p[1])] for p in parts(out, 'quarantine reason')]}
R['tables']['gate.outcome'] = {'cols': ['defect', 'injected', 'quarantined', 'repaired', 'flagged', 'unseen'], 'rows': [[p[0]] + [num(x) for x in p[1:]] for p in parts(out, 'outcome')]}
R['tables']['gate.policy'] = {'cols': ['payment_rule', 'stop_above', 'quarantined', 'share', 'decision', 'published', 'flagged', 'defective'],
                              'rows': [[p[0].split()[-1], p[1].split()[-1], num(p[2]), p[3].split()[-1], p[4].split()[-1], num(p[5]), num(p[6]), num(p[7])] for p in parts(out, 'policy') if p[0].startswith('payment rule')]}
R['tables']['gate.mutation'] = {'cols': ['rule', 'what', 'result'], 'rows': parts(out, 'mutation')}
R['tables']['gate.mutation_score'] = {'cols': ['rule', 'caught', 'of'], 'rows': [[p[0], *[int(x) for x in re.match(r'caught (\d+) of (\d+)', p[1]).groups()]] for p in parts(out, 'mutation score')]}
R['tables']['gate.freshness'] = {'cols': ['feed', 'lag_hours', 'sla_hours', 'verdict'], 'rows': [[p[0], num(p[1]), num(p[2]), p[3]] for p in parts(out, 'freshness')]}
R['tables']['gate.drift_channels'] = {'cols': ['channel', 'psi', 'orders_now', 'mean_before', 'mean_now'], 'rows': [[re.match(r'PSI channel (\S+) ([\d.]+)', p[0]).group(1), float(re.match(r'PSI channel (\S+) ([\d.]+)', p[0]).group(2)), num(p[1]), num(p[2].split('before')[0]), num(p[2].split('before,')[1])] for p in parts(out, 'drift') if p[0].startswith('PSI channel')]}

def _noise(p):
    m = re.match(r'a window of (\d+) orders when nothing changed: mean PSI ([\d.]+), 95th percentile ([\d.]+), above 0.10 in (\d+)% of 2000 splits', p[1])
    assert m, 'unexpected noise line: %r' % p
    return [p[0], int(m.group(1)), float(m.group(2)), float(m.group(3)), int(m.group(4))]


R['tables']['gate.drift_noise'] = {'cols': ['group', 'orders_now', 'mean_psi', 'p95_psi', 'above_010_pct'], 'rows': [_noise(p) for p in parts(out, 'drift') if p[0].startswith('noise ')]}
R['tables']['gate.drift_noise']['rows'] = [[r[0][len('noise '):]] + r[1:] for r in R['tables']['gate.drift_noise']['rows']]
assert [r[0] for r in R['tables']['gate.drift_noise']['rows']] == ['all orders', 'app', 'store', 'web']
vol = parts(out, 'volume')
R['counts']['gate'] = {
    'staged': one(out, r'^staged: (\d+) rows'), 'repaired': one(out, r'^staged: \d+ rows, (\d+) repaired'), 'unrepairable': one(out, r'^staged: \d+ rows, \d+ repaired \(case, spaces, alias\), (\d+) rows left'),
    'published': one(out, r'^split: \d+ rows = (\d+) published'), 'flagged': one(out, r'published \((\d+) of them flagged\)'), 'quarantined': one(out, r'\+ (\d+) quarantined'), 'quarantined_share': one(out, r'quarantined \(([\d.]+)%\)', float),
    'conserved': 'published + quarantined = staged: True' in out, 'both': one(out, r'a row in both tables: (\d+)'),
    'trap_good': one(out, r'gives a good table of (\d+) rows'), 'trap_bad': one(out, r'gives a bad table of (\d+) rows'), 'trap_lost': one(out, r'so (\d+) of \d+ rows are in neither'),
    'no_gate_published': one(out, r'^policy: no gate \| published (\d+)'), 'no_gate_defective': one(out, r'^policy: no gate \| published \d+ \| defective rows published (\d+)'),
    'volume_checked': one(out, r'^volume: days checked (\d+)'), 'volume_flagged': one(out, r'^volume: days checked \d+ \| days flagged (\d+)'), 'volume_day': re.search(r'^volume: days checked .* \| (\d{4}-\d\d-\d\d) count', out, re.M).group(1),
    'volume_count': int(re.search(r'\d{4}-\d\d-\d\d count (\d+), mean', out).group(1)),
    'volume_mean': float(re.search(r'count \d+, mean ([\d.]+), sd', out).group(1)), 'volume_sd': float(re.search(r', sd ([\d.]+), z', out).group(1)), 'volume_z': float(re.search(r'^volume: days checked .*, z (-?[\d.]+)$', out, re.M).group(1)),
    'half_day': re.search(r'a day with half the orders \(11\) on (\S+)', out).group(1),
    'half_mean_with': float(re.search(r'with the empty day: mean ([\d.]+), sd ([\d.]+), z (-?[\d.]+)', out).group(1)), 'half_sd_with': float(re.search(r'with the empty day: mean ([\d.]+), sd ([\d.]+), z (-?[\d.]+)', out).group(2)),
    'half_z_with': float(re.search(r'with the empty day: mean ([\d.]+), sd ([\d.]+), z (-?[\d.]+)', out).group(3)),
    'half_mean_without': float(re.search(r'without it: mean ([\d.]+), sd ([\d.]+), z (-?[\d.]+)', out).group(1)), 'half_sd_without': float(re.search(r'without it: mean ([\d.]+), sd ([\d.]+), z (-?[\d.]+)', out).group(2)),
    'half_z_without': float(re.search(r'without it: mean ([\d.]+), sd ([\d.]+), z (-?[\d.]+)', out).group(3)),
    'drift_base': one(out, r'^drift: baseline (\d+) orders'), 'drift_now': one(out, r'current (\d+) orders from'), 'drift_mean_before': one(out, r'^drift: mean amount (\d+) before'), 'drift_mean_now': one(out, r'before, (\d+) now'),
    'drift_mean_change': one(out, r'now \((-?\d+)%\)'), 'psi_all': one(out, r'^drift: PSI all orders ([\d.]+)', float), 'mutation_rules': one(out, r'^mutation baseline: \d+ rows in the clean table, (\d+) rules'),
    'mutation_rows': one(out, r'^mutation baseline: (\d+) rows in the clean table'), 'mutation_failing': one(out, r'rows failing any rule: (\d+)')}
G = R['counts']['gate']
assert G['staged'] == 2018 and G['quarantined'] == 92 and G['conserved'] and G['both'] == 0 and G['trap_lost'] == 6 and G['volume_flagged'] == 1 and G['mutation_failing'] == 0

# ---- mission 3: a contract ---------------------------------------------------------------------------------------------------------------------------------------
out = run('contract.py', 'contract.run')
R['tables']['contract.catches'] = {'cols': ['defect', 'injected', 'seen', 'needs'], 'rows': [[p[0], num(p[1]), num(p[2]), p[3].replace('needs ', '')] for p in parts(out, 'catches')]}
chg = [p for p in parts(out, 'change') if len(p) == 4]
R['tables']['contract.changes'] = {'cols': ['change', 'verdict', 'why', 'breaks'], 'rows': [[p[0], p[1], p[2], p[3].replace('breaks ', '')] for p in chg]}
R['tables']['contract.versions'] = {'cols': ['change', 'from', 'to'], 'rows': [[p[0], *re.match(r'(\S+) -> (\S+)', p[1]).groups()] for p in parts(out, 'version')]}
seen = [p for p in parts(out, 'change') if len(p) == 3][0]
R['counts']['contract'] = {
    'name': one(out, r'^contract: (\S+) ', str), 'version': one(out, r'^contract: \S+ (\S+) \|', str), 'owner': one(out, r'owner (\S+) \|', str), 'fields': one(out, r'\| (\d+) fields'),
    'valid': one(out, r'^schema: (\d+) of \d+ records are valid'), 'records': one(out, r'^schema: \d+ of (\d+) records are valid'), 'invalid': one(out, r'records are valid, (\d+) fail'),
    'keywords': {m.group(1): int(m.group(2)) for m in re.finditer(r'(enum|minimum|pattern|type) (\d+)', re.search(r'keywords that failed: (.*)$', out, re.M).group(1))},
    'seen_total': sum(r[2] for r in R['tables']['contract.catches']['rows']), 'injected_total': sum(r[1] for r in R['tables']['contract.catches']['rows']),
    'units_schema_only': num(seen[1]), 'units_contract': num(seen[2]), 'bad_record_errors': re.search(r'errors: (.*)$', out, re.M).group(1),
    'ci_verdict': re.search(r'^ci: (FAIL.*|pass)$', out, re.M).group(1), 'ci_lines': [l[4:] for l in out.split('\n') if l.startswith('ci: ')]}
assert len(chg) == 13 and R['counts']['contract']['units_schema_only'] == 0 and R['counts']['contract']['units_contract'] == 1

# ---- mission 4: lineage ---------------------------------------------------------------------------------------------------------------------------------------------
out = run('lineage.py', 'lineage.run')
lines = out.split('\n')
first, last = lines.index('{'), max(i for i, l in enumerate(lines) if l == '}')
R['text']['openlineage.event'] = '\n'.join(lines[first:last + 1])
R['tables']['lineage.models'] = {'cols': ['model', 'rows'], 'rows': [[m.group(1), int(m.group(2))] for m in re.finditer(r'(\w+) (\d+) rows', re.search(r'^models: ran \d+ in order \| (.*)$', out, re.M).group(1))]}
R['tables']['lineage.edges'] = {'cols': ['to', 'from'], 'rows': [m.groups() for m in re.finditer(r'^edge: (\S+) <- (\S+)$', out, re.M)]}
R['tables']['lineage.columns'] = {'cols': ['to_table', 'to_column', 'from_table', 'from_column'], 'rows': [list(m.groups()) for m in re.finditer(r'^column: (\w+)\.(\w+) <- (\w+)\.(\w+)$', out, re.M)]}
R['tables']['lineage.impact'] = {'cols': ['column', 'tables_by_table_lineage', 'columns_by_column_lineage', 'tables_with_those_columns'], 'rows': [[p[0].replace('raw_orders.', ''), num(p[1]), num(p[2]), num(p[3])] for p in parts(out, 'impact')]}
R['tables']['lineage.reach'] = {'cols': ['column', 'hops', 'reaches'], 'rows': [[p[0].replace('raw_orders.', ''), num(p[1]), p[2]] for p in parts(out, 'reach')]}
R['counts']['lineage'] = {
    'models': one(out, r'^models: ran (\d+) in order'), 'table_edges': one(out, r'^lineage: (\d+) table edges'), 'column_edges': one(out, r'^lineage: \d+ table edges, (\d+) column edges'),
    'roots': [l[6:] for l in lines if l.startswith('root: ')], 'walk_same': 'found the same columns: True' in out, 'notify': re.search(r'^notify: (.*)$', out, re.M).group(1),
    'event_lines_full': one(out, r'The full event has (\d+) lines'), 'event_columns': one(out, r', (\d+) output columns with lineage')}
assert R['counts']['lineage']['walk_same']

# ---- mission 5: privacy ---------------------------------------------------------------------------------------------------------------------------------------------
out = run('privacy.py', 'privacy.run')
R['tables']['privacy.pii'] = {'cols': ['column', 'by_name', 'by_values', 'of'], 'rows': [[p[0], p[1].replace('by its name: ', ''), p[2].replace('by its values: ', ''), p[3].replace('of ', '')] for p in parts(out, 'pii')]}
R['tables']['privacy.k'] = {'cols': ['level', 'groups', 'smallest', 'largest', 'below_k'], 'rows': [[p[0], num(p[1]), num(p[2]), num(p[3]), int(re.search(r'(\d+)$', p[4]).group(1))] for p in parts(out, 'k') if len(p) == 5]}
R['tables']['privacy.views'] = {'cols': ['who', 'order_id', 'email'], 'rows': [[m.group(1), int(m.group(2)), m.group(3)] for m in re.finditer(r'^view: (\w+) sees order (\d+) email (\S+)$', out, re.M)]}
erase = {m.group(1): {kv.split(' ')[0]: int(kv.split(' ')[1]) for kv in m.group(2).split(', ') if ' ' in kv and kv.split(' ')[1].isdigit()} for m in re.finditer(r'^erase: customer 17 (before|after the deletes) \| (.*)$', out, re.M)}
R['counts']['privacy'] = {
    'token_email': 'customer17@mail.example', 'token': re.search(r'^token: \S+ becomes (\w+)$', out, re.M).group(1), 'join_email': one(out, r'on the email (\d+) rows'), 'join_token': one(out, r'on the token (\d+) rows'),
    'token_other_key': re.search(r'another key gives (\w+),', out).group(1), 'guesses': 1000, 'plain_total': one(out, r'^attack: 1,000 guessed emails against (\d+) plain'), 'plain_found': one(out, r'plain SHA-256 hashes: (\d+) found'),
    'keyed_found': one(out, r'keyed tokens: (\d+) found'), 'k_removed': one(out, r'decade, with the groups of fewer than 8 people removed: (\d+) groups removed'), 'k_left': one(out, r'removed, (\d+) people left of 200'),
    'erase_before': erase['before'], 'erase_after': erase['after the deletes'], 'erase_pii': one(out, r'deleted (\d+) row of customers_pii'), 'erase_orders': one(out, r'made (\d+) orders anonymous'), 'erase_notes': one(out, r'deleted (\d+) row of support_notes'),
    'erase_final': re.search(r'scrub of the free text \| (.*)$', out, re.M).group(1), 'retention_before': one(out, r'^retention: support_notes keep 365 days \| before (\d+) rows'),
    'retention_deleted': one(out, r'\| deleted (\d+) \|'), 'retention_after': one(out, r'\| after (\d+)$')}
P = R['counts']['privacy']
assert P['plain_found'] == 200 and P['keyed_found'] == 0 and P['join_email'] == P['join_token'] and P['erase_final'] == 'nothing found'

# ---- the coding round ------------------------------------------------------------------------------------------------------------------------------------------------
out = run('challenge.py', 'challenge.run')
R['tables']['challenge.checks'] = {'cols': ['check', 'result'], 'rows': parts(out, 'check')}
R['tables']['challenge.controls'] = {'cols': ['solution', 'result'], 'rows': parts(out, 'control')}
R['counts']['challenge'] = {'rows': 40, 'quarantined': one(out, r'^data: 40 rows, (\d+) of them fail an error rule'), 'hits': one(out, r'(\d+) rule hits on error rules'), 'results': re.search(r'^result: (.*)$', out, re.M).group(1), 'quarantine': re.search(r'^quarantine: (.*)$', out, re.M).group(1)}
assert all(r[1] == 'pass' for r in R['tables']['challenge.checks']['rows']) and len(R['tables']['challenge.controls']['rows']) == 4 and all(r[1].startswith('FAIL') for r in R['tables']['challenge.controls']['rows'])

path = qlib.write_real(args.out)
print('wrote', path, '(%d bytes)' % path.stat().st_size)
