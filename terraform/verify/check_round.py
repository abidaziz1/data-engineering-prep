#!/usr/bin/env python3
"""Run a plan gate on the plans that the course recorded, and say what it got wrong.

    python check_round.py round/starter.py          your own file: it must define check(plan, protected)

The plans come from ../js/real.js: the JSON of `terraform show -json` for plans that real Terraform made against an AWS emulator.
The script loads and runs the file that you give it. Only give it code that you wrote or read."""
import json
import pathlib
import sys

HERE = pathlib.Path(__file__).resolve().parent
STORED = ['aws_s3_bucket', 'aws_glue_catalog_database', 'aws_secretsmanager_secret']      # types that hold something you cannot rebuild

# (name, plan, protected types, the addresses a correct gate returns)
CASES = [
    ('first apply: all new', 'first', STORED, []),
    ('a tag changes', 'tag', STORED, []),
    ('bucket renamed', 'rename', STORED, ['aws_s3_bucket.raw']),
    ('renamed, create first', 'rename_cbd', STORED, ['aws_s3_bucket.raw']),
    ('versioning blocks protected too', 'rename', STORED + ['aws_s3_bucket_versioning'], ['aws_s3_bucket.raw', 'aws_s3_bucket_versioning.raw']),
    ('database block deleted', 'drop_db', STORED, ['aws_glue_catalog_database.lake']),
    ('database handed over with removed', 'forget', STORED, []),
    ('renamed with no moved block', 'rename_code', STORED, ['aws_s3_bucket.landing']),
    ('renamed with a moved block', 'moved', STORED, []),
    ('count loses its first item', 'count_raw', STORED, ['aws_s3_bucket.layer[0]', 'aws_s3_bucket.layer[1]', 'aws_s3_bucket.layer[2]']),
    ('for_each loses one key', 'for_each_raw', STORED, ['aws_s3_bucket.layer["raw"]']),
    ('versioning switched back on', 'drift_versioning', STORED, []),
    ('an old bucket imported', 'import', STORED, []),
]


def plans():
    text = (HERE.parent / 'js' / 'real.js').read_text()
    return json.loads(text[text.index('LAB.real = ') + len('LAB.real = '):].rstrip().rstrip(';'))['plans']


def run(check):
    """[{case, want, got, ok}] for every case. A crash counts as a wrong answer."""
    recorded, out = plans(), []
    for name, key, protected, want in CASES:
        try:
            got = check(json.loads(json.dumps(recorded[key])), set(protected))
            got = list(got) if got is not None else None
        except Exception as e:                                    # the report names the error instead of stopping
            got = '%s: %s' % (type(e).__name__, e)
        out.append({'case': name, 'want': want, 'got': got, 'ok': got == want})
    return out


def load(path):
    scope = {}
    exec(compile(pathlib.Path(path).read_text(), str(path), 'exec'), scope)
    return scope['check']


def report(results):
    lines = []
    for r in results:
        lines.append('%s  %s' % ('PASS' if r['ok'] else 'FAIL', r['case']))
        if not r['ok']:
            lines.append('      wanted %s' % (', '.join(r['want']) or 'nothing'))
            lines.append('      got    %s' % (r['got'] if isinstance(r['got'], str) else ', '.join(r['got']) if r['got'] else 'nothing'))
    bad = sum(1 for r in results if not r['ok'])
    lines.append('%d of %d cases right' % (len(results) - bad, len(results)))
    return '\n'.join(lines)


if __name__ == '__main__':
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    results = run(load(sys.argv[1]))
    print(report(results))
    sys.exit(0 if all(r['ok'] for r in results) else 1)
