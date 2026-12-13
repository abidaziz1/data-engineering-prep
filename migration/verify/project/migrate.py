"""migrate.py: the extract of BrewDesk in, the tables of the warehouse out, driven by mapping.yaml.

Every source row ends in exactly one place, and the ledger says which: loaded, an older copy of the same key (duplicate), left behind by a decision (filtered) or rejected with a reason.
The load goes in batches. In `replace` mode a batch is one transaction that first deletes what an earlier try of the same batch wrote, so a rerun gives the same tables.

Usage:  python migrate.py [--extract out/extract] [--db out/target.duckdb] [--mapping mapping.yaml] [--mode replace|append] [--fail-at N] [--resume] [--check-only] [--show-sql TABLE]
"""
import argparse
import csv
import io
import pathlib
import sys
from decimal import Decimal

import duckdb
import yaml

HERE = pathlib.Path(__file__).resolve().parent


class Scope(dict):
    """The names that an expression of the mapping may use between braces. An unknown name stays as it is."""
    def __missing__(self, key):
        return '{' + key + '}'


def load_spec(path=None):
    return yaml.safe_load(pathlib.Path(path or HERE / 'mapping.yaml').read_text())


def scope(spec, t):
    s = Scope(timezone=spec['timezone'], rh_from=spec['repeated_hour']['from'], rh_to=spec['repeated_hour']['to'])
    for k, v in (t.get('let') or {}).items():
        s[k] = v.format_map(s)
    return s


def batch_expr(spec, name):
    if name == 'customers':
        return '0'
    b, n = spec['batches'], 'TRY_CAST(ORD_NO AS INTEGER)'
    return 'CASE WHEN %s < %d THEN 1 ELSE (%s - %d) // %d + 1 END' % (n, b['first_order'], n, b['first_order'], b['size'])


def typed_sql(spec, t, name, batch='0'):
    """One SELECT that reads the landing table and gives every target column, plus a flag per column that says whether the source could not be read."""
    s = scope(spec, t)
    out = ['src_row', '%s AS src_key' % t['key'], '%s AS batch' % batch]
    if t.get('keep_latest'):
        out.append('%s AS keep_key' % t['keep_latest'])
    if t.get('skip'):
        out.append('(%s) AS is_skipped' % t['skip']['when'])
    for c in t['columns']:
        expr, nul = c['expr'].format_map(s), c.get('null_if', '').format_map(s)
        out.append('CASE WHEN %s THEN NULL ELSE %s END AS %s' % (nul, expr, c['name']) if nul else '%s AS %s' % (expr, c['name']))
        out.append('%s AS bad_%s' % ('false' if c.get('lenient') else ('CASE WHEN %s THEN false ELSE (%s) IS NULL END' % (nul, expr)) if nul else '(%s) IS NULL' % expr, c['name']))
    return 'SELECT\n  ' + ',\n  '.join(out) + '\nFROM land_%s' % name


def judged_sql(spec, name, b):
    t = spec['tables'][name]
    steps = []
    if t.get('keep_latest'):
        steps.append(('rn > 1', 'duplicate', 'an older copy of the same key'))
    if t.get('skip'):
        steps.append(('is_skipped', 'filtered', t['skip']['reason']))
    steps += [('bad_' + c['name'], 'rejected', 'cannot read ' + c['name']) for c in t['columns'] if not c.get('lenient')]
    steps += [('(%s)' % r['when'], r.get('disposition', 'rejected'), r['reason']) for r in t.get('rules', [])]
    disp = 'CASE\n' + ''.join("    WHEN %s THEN '%s'\n" % (w, d) for w, d, _ in steps) + "    ELSE 'loaded'\n  END"
    why = 'CASE\n' + ''.join("    WHEN %s THEN '%s'\n" % (w, r) for w, _, r in steps) + '    ELSE NULL\n  END'
    rank = 'row_number() OVER (PARTITION BY src_key ORDER BY keep_key DESC NULLS LAST, src_row DESC)' if t.get('keep_latest') else '1'
    return ('CREATE OR REPLACE TEMP TABLE judged AS\nWITH typed AS (\n%s\n),\nranked AS (SELECT *, %s AS rn FROM typed)\nSELECT *,\n  %s AS disposition,\n  %s AS reason\nFROM ranked\nWHERE batch = %d'
            % (typed_sql(spec, t, name, batch_expr(spec, name)), rank, disp, why, b))


def land(con, spec, extract):
    """Read each file as text, exactly as it came. Nothing is converted here: the typed tables are built from these."""
    for name, t in spec['tables'].items():
        con.execute("CREATE OR REPLACE TABLE land_%s AS SELECT row_number() OVER () AS src_row, * FROM read_csv('%s', delim='|', quote='\"', escape='\"', header=true, all_varchar=true, nullstr='\\N', encoding='latin-1')"
                    % (name, pathlib.Path(extract) / t['file']))


def repeated_hour(con, spec):
    """In the hour that happened twice, the order number tells which run an order belongs to: a time that is earlier than a time before it starts the second run."""
    rh, local = spec['repeated_hour'], "try_strptime(ORD_TS, '%d.%m.%Y %H:%M:%S')"
    con.execute("""CREATE OR REPLACE TABLE repeated_hour AS
WITH w AS (SELECT TRY_CAST(ORD_NO AS INTEGER) AS order_no, %s AS ts FROM land_orders WHERE %s >= TIMESTAMP '%s' AND %s < TIMESTAMP '%s'),
     j AS (SELECT order_no, ts < max(ts) OVER (ORDER BY order_no ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING) AS went_back FROM w)
SELECT order_no, max(CAST(coalesce(went_back, false) AS INTEGER)) OVER (ORDER BY order_no) = 1 AS second_pass FROM j""" % (local, local, rh['from'], local, rh['to']))


def create_tables(con, spec):
    for t in spec['tables'].values():
        con.execute('CREATE TABLE IF NOT EXISTS %s (%s)' % (t['target'], ', '.join('%s %s' % (c['name'], c['type']) for c in t['columns'])))
    con.execute('CREATE TABLE IF NOT EXISTS migration_ledger (tbl VARCHAR, src_row INTEGER, src_key BIGINT, batch INTEGER, disposition VARCHAR, reason VARCHAR)')
    con.execute('CREATE TABLE IF NOT EXISTS migration_log (batch INTEGER, tbl VARCHAR, rows_read INTEGER, loaded INTEGER, duplicate INTEGER, filtered INTEGER, rejected INTEGER, status VARCHAR)')


def check_extract(spec, extract, out=print):
    """Compare what arrived with what BrewDesk says it sent: the rows and a sum from control.txt, and the header of each file. Plain Python, so that it does not share a parser with the load."""
    extract = pathlib.Path(extract)
    control = {}
    for line in (extract / 'control.txt').read_text(encoding='latin-1').splitlines()[1:]:
        name, *rest = line.split()
        control[name] = dict(kv.split('=') for kv in rest)
    problems = 0
    for name, t in spec['tables'].items():
        raw = (extract / t['file']).read_bytes().decode('latin-1')
        rows = list(csv.reader(io.StringIO(raw, newline=''), delimiter='|', quotechar='"'))
        header, body = rows[0], rows[1:]
        full = [r for r in body if len(r) == len(header)]
        c = control[name]
        fields = ['rows %d of %s' % (len(full), c['rows']), 'header ' + ('ok' if header == t['header'] else 'differs')]
        bad = len(full) != int(c['rows']) or header != t['header']
        for key in ('sum_total', 'sum_credit_limit'):
            if key in c:
                got = sum(Decimal(r[5].replace('.', '').replace(',', '.')) for r in full)
                fields.append('%s %s' % (key, 'ok' if got == Decimal(c[key]) else '%s of %s' % (got, c[key])))
                bad = bad or got != Decimal(c[key])
        if len(full) != len(body):
            fields.append('the last line has %d of %d fields' % (len(body[-1]), len(header)))
            bad = True
        problems += bad
        out('extract check: %s | %s' % (t['file'], ' | '.join(fields)))
    out('extract %s' % ('accepted' if not problems else 'rejected: %d file%s do%s not match the control file' % (problems, '' if problems == 1 else 's', 'es' if problems == 1 else '')))
    return not problems


def load_table(con, spec, name, b, mode, out):
    t = spec['tables'][name]
    con.execute(judged_sql(spec, name, b))
    counts = dict(con.execute('SELECT disposition, count(*) FROM judged GROUP BY 1').fetchall())
    n = sum(counts.values())
    if mode == 'replace':                                          # what an earlier try of this batch wrote goes first, so that a rerun is the same as a first run
        if name == 'customers':
            con.execute('DELETE FROM %s' % t['target'])
        else:
            lo = spec['batches']['first_order'] + (b - 1) * spec['batches']['size']
            con.execute('DELETE FROM %s WHERE order_id BETWEEN %d AND %d' % (t['target'], lo, lo + spec['batches']['size'] - 1))
        con.execute("DELETE FROM migration_ledger WHERE tbl = '%s' AND batch = %d" % (name, b))
        con.execute("DELETE FROM migration_log WHERE tbl = '%s' AND batch = %d" % (name, b))
    cols = ', '.join(c['name'] for c in t['columns'])
    con.execute("INSERT INTO %s (%s) SELECT %s FROM judged WHERE disposition = 'loaded'" % (t['target'], cols, cols))
    con.execute("INSERT INTO migration_ledger SELECT '%s', src_row, src_key, batch, disposition, reason FROM judged" % name)
    con.execute("INSERT INTO migration_log VALUES (%d, '%s', %d, %d, %d, %d, %d, 'done')" % (b, name, n, counts.get('loaded', 0), counts.get('duplicate', 0), counts.get('filtered', 0), counts.get('rejected', 0)))
    out('batch %d | %s | read %d | loaded %d | duplicate %d | filtered %d | rejected %d' % (b, name, n, counts.get('loaded', 0), counts.get('duplicate', 0), counts.get('filtered', 0), counts.get('rejected', 0)))


def run(spec, extract, db, mode='replace', fail_at=None, resume=False, out=print):
    con = duckdb.connect(str(db))
    con.execute("SET TimeZone = 'UTC'")
    land(con, spec, extract)
    create_tables(con, spec)
    repeated_hour(con, spec)
    last = con.execute('SELECT max(%s) FROM land_orders' % batch_expr(spec, 'orders')).fetchone()[0]
    done = {r[0] for r in con.execute("SELECT batch FROM migration_log GROUP BY batch HAVING count(*) = (CASE WHEN batch = 0 THEN 1 ELSE 2 END) AND min(status) = 'done'").fetchall()} if resume else set()
    for b in range(0, last + 1):
        if b in done:
            out('batch %d | skipped, done in an earlier run' % b)
            continue
        names = ['customers'] if b == 0 else ['orders', 'order_lines']
        try:
            if mode == 'replace':
                con.execute('BEGIN TRANSACTION')
            for name in names:
                load_table(con, spec, name, b, mode, out)
                if fail_at == b and name == 'orders':
                    raise RuntimeError('the connection to the warehouse dropped')
            if mode == 'replace':
                con.execute('COMMIT')
        except Exception as e:                                       # noqa: BLE001
            if mode == 'replace':
                con.execute('ROLLBACK')
            out('batch %d | failed: %s%s' % (b, e, ' | rolled back' if mode == 'replace' else ' | nothing was rolled back'))
            con.close()
            return 1
    out('')
    for name in spec['tables']:
        r = con.execute("SELECT sum(rows_read), sum(loaded), sum(duplicate), sum(filtered), sum(rejected) FROM migration_log WHERE tbl = '%s'" % name).fetchone()
        out('total | %s | read %d | loaded %d | duplicate %d | filtered %d | rejected %d | accounted for %s' % ((name,) + tuple(int(x) for x in r) + ('yes' if r[0] == sum(r[1:]) else 'NO',)))
    for tbl, why, n in con.execute("SELECT tbl, reason, count(*) FROM migration_ledger WHERE disposition <> 'loaded' GROUP BY 1, 2 ORDER BY 1, 3 DESC, 2").fetchall():
        out('left out | %s | %s | %d' % (tbl, why, n))
    con.close()
    return 0


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument('--extract', default='out/extract')
    ap.add_argument('--db', default='out/target.duckdb')
    ap.add_argument('--mapping', default=str(HERE / 'mapping.yaml'))
    ap.add_argument('--mode', choices=['replace', 'append'], default='replace')
    ap.add_argument('--fail-at', type=int)
    ap.add_argument('--resume', action='store_true')
    ap.add_argument('--check-only', action='store_true')
    ap.add_argument('--show-sql')
    a = ap.parse_args(argv)
    spec = load_spec(a.mapping)
    if a.show_sql:
        print(judged_sql(spec, a.show_sql, 1))
        return 0
    if not check_extract(spec, a.extract):
        return 2
    if a.check_only:
        return 0
    return run(spec, a.extract, a.db, a.mode, a.fail_at, a.resume)


if __name__ == '__main__':
    sys.exit(main())
