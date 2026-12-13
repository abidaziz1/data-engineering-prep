"""Mission 3: a data contract. The contract of the orders feed is a YAML file. This program turns its fields into a JSON Schema, validates every row of the feed, says which of the
injected defects a schema can see, and then classifies thirteen changes of the contract as safe, a warning or breaking, and names the consumers that a change would break."""
import copy
import pathlib

import yaml
from jsonschema import Draft202012Validator

from brewfeed import build

HERE = pathlib.Path(__file__).resolve().parent
contract = yaml.safe_load((HERE / 'orders.contract.yaml').read_text())


def to_schema(c):
    """The part of a contract that a validator can check one record at a time."""
    props, rules = {}, []
    for name, f in c['fields'].items():
        p = {'type': [f['type'], 'null'] if f.get('nullable') else f['type']}
        p.update({k: f[k] for k in ('enum', 'minimum', 'pattern', 'const') if k in f})
        props[name] = p
        for col, vals in f.get('required_when', {}).items():       # if the channel is app or web, the customer must be there
            rules.append({'if': {'properties': {col: {'enum': vals}}, 'required': [col]}, 'then': {'properties': {name: {'type': f['type']}}}})
    return {'$schema': 'https://json-schema.org/draft/2020-12/schema', 'type': 'object', 'required': list(props), 'properties': props, 'additionalProperties': False, 'allOf': rules}


schema = to_schema(contract)
Draft202012Validator.check_schema(schema)
validator = Draft202012Validator(schema)
print('contract: %s %s | owner %s | %d fields | primary key %s | consumers %s' % (contract['name'], contract['version'], contract['owner'], len(contract['fields']), ', '.join(contract['primary_key']), ', '.join(contract['consumers'])))

# ---- validate the feed, one record at a time -------------------------------------------------------------------------------------------------------------
con = build()
cols = [c[0] for c in con.execute('DESCRIBE raw_orders').fetchall()]
iso = lambda v: v.strftime('%Y-%m-%dT%H:%M:%S') if hasattr(v, 'strftime') else v
records = [dict(zip(cols, [iso(v) for v in row])) for row in con.execute('SELECT * FROM raw_orders ORDER BY order_id, loaded_at').fetchall()]
failed, keywords = {}, {}
for rec in records:
    kws = sorted({e.validator for e in validator.iter_errors(rec)})
    if kws:
        failed.setdefault(rec['order_id'], set()).update(kws)
        for k in kws:
            keywords[k] = keywords.get(k, 0) + 1
print('schema: %d of %d records are valid, %d fail | keywords that failed: %s' % (len(records) - sum(1 for r in records if r['order_id'] in failed), len(records), sum(1 for r in records if r['order_id'] in failed),
                                                                                  ', '.join('%s %d' % kv for kv in sorted(keywords.items()))))
NEEDS = {'null_customer': 'the record itself', 'null_status': 'the record itself', 'status_case': 'the record itself', 'status_space': 'the record itself', 'status_alias': 'the record itself',
         'negative': 'the record itself', 'bad_email': 'the record itself', 'orphan_store': 'another table', 'future': 'two fields compared', 'duplicate': 'another row',
         'mismatch': 'another system', 'no_payment': 'another system', 'unit_change': 'the history of the data'}
for defect, n in con.execute('SELECT defect, count(*) FROM truth GROUP BY 1 ORDER BY 1').fetchall():
    ids = {r[0] for r in con.execute("SELECT order_id FROM truth WHERE defect = '%s'" % defect).fetchall()}
    print('catches: %s | injected %d | seen by the schema %d | needs %s' % (defect, n, len(ids & set(failed)), NEEDS[defect]))
sample = records[0]
print('example: a valid record %s' % {k: sample[k] for k in ('order_id', 'store_id', 'status', 'amount_cents')})
bad = dict(sample, status='done', amount_cents=-5)
print('example: the same record with status done and amount -5 | errors: %s' % '; '.join(sorted('%s: %s' % (e.validator, e.message[:60]) for e in validator.iter_errors(bad))))

# ---- change the contract: safe, a warning, or breaking ----------------------------------------------------------------------------------------------------
RANK = {'safe': 0, 'warn': 1, 'breaking': 2}


def diff(old, new, units=True):
    """What changed between two contracts, for a consumer that was built against the old one. Each item: field, verdict, reason."""
    out, o, n = [], old['fields'], new['fields']
    out += [(f, 'breaking', 'is gone (dropped or renamed), and a consumer that reads it fails') for f in o if f not in n]
    out += [(f, 'safe', 'is new, and nobody reads it yet' + ('' if n[f].get('nullable') else ', and history needs a default')) for f in n if f not in o]
    for f in o:
        if f not in n:
            continue
        a, b = o[f], n[f]
        if a['type'] != b['type']:
            out.append((f, 'breaking', 'type changed from %s to %s' % (a['type'], b['type'])))
        elif a.get('bits', 32) != b.get('bits', 32):
            out.append((f, 'safe' if b.get('bits', 32) > a.get('bits', 32) else 'breaking', '%s from %d to %d bits' % ('widened' if b.get('bits', 32) > a.get('bits', 32) else 'narrowed', a.get('bits', 32), b.get('bits', 32))))
        if a.get('nullable', False) != b.get('nullable', False):
            out.append((f, 'safe' if a.get('nullable') else 'breaking', 'NULL is now %s' % ('not allowed' if a.get('nullable') else 'allowed, and a consumer may rely on a value')))
        if set(b.get('enum', [])) - set(a.get('enum', [])):
            out.append((f, 'warn', 'new value %s, and a consumer with a CASE over the values sees NULL' % ', '.join(sorted(set(b['enum']) - set(a['enum'])))))
        if set(a.get('enum', [])) - set(b.get('enum', [])):
            out.append((f, 'safe', 'value %s will not come any more' % ', '.join(sorted(set(a['enum']) - set(b['enum'])))))
        if b.get('minimum', 0) > a.get('minimum', 0):
            out.append((f, 'safe', 'the lowest value is higher now, %s' % b['minimum']))
        if units and a.get('unit') != b.get('unit'):
            out.append((f, 'breaking', 'the unit changed from %s to %s, and every number means something else' % (a.get('unit'), b.get('unit'))))
    if old['primary_key'] != new['primary_key']:
        out.append((','.join(new['primary_key']), 'breaking', 'the grain changed, from one row for each %s to one row for each %s' % (', '.join(old['primary_key']), ', '.join(new['primary_key']))))
    return out


def edit(fn):
    c = copy.deepcopy(contract)
    fn(c)
    return c


def drop(f):
    return lambda c: c['fields'].pop(f)


def rename(f, g):
    def go(c):
        c['fields'] = {(g if k == f else k): v for k, v in c['fields'].items()}
    return go


CASES = [
    ('add the optional column tip_cents', lambda c: c['fields'].update(tip_cents={'type': 'integer', 'nullable': True})),
    ('add the required column region', lambda c: c['fields'].update(region={'type': 'string'})),
    ('drop the column email', drop('email')),
    ('rename amount_cents to amount', rename('amount_cents', 'amount')),
    ('widen customer_id to 64 bits', lambda c: c['fields']['customer_id'].update(bits=64)),
    ('narrow amount_cents to 32 bits', lambda c: c['fields']['amount_cents'].update(bits=32)),
    ('change status from text to a number', lambda c: c['fields']['status'].update(type='integer')),
    ('make customer_id required', lambda c: c['fields']['customer_id'].update(nullable=False)),
    ('allow NULL in store_id', lambda c: c['fields']['store_id'].update(nullable=True)),
    ('add the channel kiosk', lambda c: c['fields']['channel'].update(enum=['app', 'store', 'web', 'kiosk'])),
    ('stop sending the channel web', lambda c: c['fields']['channel'].update(enum=['app', 'store'])),
    ('send dollars instead of cents', lambda c: c['fields']['amount_cents'].update(unit='dollars')),
    ('one row for each order line, not each order', lambda c: c.update(primary_key=['order_id', 'line_no'])),
]
for title, fn in CASES:
    new = edit(fn)
    ch = diff(contract, new)
    worst = max((v for _, v, _ in ch), key=lambda v: RANK[v], default='safe')
    grain = contract['primary_key'] != new['primary_key']                       # a new grain changes the meaning of every row, for everybody
    hit = sorted(who for who, cols_ in contract['consumers'].items() if grain or any(f in cols_ and v == 'breaking' for f, v, _ in ch))
    print('change: %s | %s | %s | breaks %s' % (title, worst, '; '.join('%s %s' % (f, r) for f, v, r in ch), ', '.join(hit) or 'nobody'))
unit_new = edit(CASES[11][1])
print('change: send dollars instead of cents, seen by a diff of the schema only | %d changes found, seen by the contract | %d' % (len(diff(contract, unit_new, units=False)), len(diff(contract, unit_new))))

# ---- the version number and the check in the pull request --------------------------------------------------------------------------------------------------
major, minor, patch = (int(x) for x in contract['version'].split('.'))


def next_version(ch):
    worst = max((v for _, v, _ in ch), key=lambda v: RANK[v], default=None)
    if worst == 'breaking':
        return '%d.0.0' % (major + 1)
    return '%d.%d.0' % (major, minor + 1) if ch else '%d.%d.%d' % (major, minor, patch + 1)


for title, fn in (CASES[0], CASES[2], CASES[9]):
    print('version: %s | %s -> %s' % (title, contract['version'], next_version(diff(contract, edit(fn)))))
proposed = edit(CASES[2][1])
proposed['version'] = '1.3.0'
found = diff(contract, proposed)
print('ci: the pull request changes %s from %s to %s' % (contract['name'], contract['version'], proposed['version']))
for f, v, r in found:
    print('ci: %s | %s %s' % (v.upper(), f, r))
major_needed = next_version(found)
print('ci: %s' % ('FAIL: a breaking change needs version %s, the pull request says %s' % (major_needed, proposed['version']) if major_needed.split('.')[0] != proposed['version'].split('.')[0] else 'pass'))
