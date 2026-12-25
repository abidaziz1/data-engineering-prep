"""Records the coding rounds of the SQL course, so that the page can check the SQL that a learner types.

practice.py holds the content: tables, changed tables, and queries to choose from. This script runs them and writes sql/js/practice.js.

    python3 sql/verify/capture_practice.py            write js/practice.js
    python3 sql/verify/capture_practice.py --check    run everything again and compare with js/practice.js

What it proves before it writes anything:
  1. The solution of the course is right on the tables of the page and on every changed version, on DuckDB and on PostgreSQL, in rows and in order.
  2. SQLite, the engine of the page, gives the same rows. A round with dates has its own SQLite text (ref), because SQLite has no date type.
  3. At least one ready query is right, and every wrong one fails somewhere.
  4. Every changed version of the tables catches a query that is right on the page. A version that catches nobody would only cost time.
"""
import copy
import datetime
import decimal
import json
import pathlib
import subprocess
import sys

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parent.parent
sys.path.insert(0, str(HERE))
import brewdata   # noqa: E402
import engines    # noqa: E402
import practice   # noqa: E402
import rec        # noqa: E402

D = decimal.Decimal
EXTRA = {'store_day': 'store_day', 'incoming': 'store_day', 'acct': 'acct', 'fact_sales': 'star', 'dim_product': 'star', 'dim_date': 'star'}   # tables that a setup script of the course makes
KEYS = {'store_day': 'PRIMARY KEY (store_id, day)', 'acct': 'PRIMARY KEY (id)'}
SQLJS = '1.17.0'


# ------------------------------------------------------------------------------------------------------------ the tables
def world():
    """types and rows of every table that a round uses. The course's own data and setup scripts are the source."""
    used = sorted({t for r in practice.ROUNDS.values() for t in r['tables']})
    types, base = {}, {}
    duck = engines.DuckEngine()
    for st in engines.split_statements(brewdata.mini_script()):
        duck.run(st)
    done = set()
    for t in used:
        if t in EXTRA and EXTRA[t] not in done:
            done.add(EXTRA[t])
            for st in engines.split_statements(rec.SETUPS[EXTRA[t]]):
                duck.run(st)
        types[t] = [(c, 'DECIMAL(10,2)' if y.startswith('DECIMAL') else y) for c, y in duck.con.execute("SELECT column_name, data_type FROM information_schema.columns WHERE table_name = ? ORDER BY ordinal_position", [t]).fetchall()]
        rows = duck.run('SELECT * FROM ' + t + (' ORDER BY ALL' if EXTRA.get(t) == 'star' else '')).rows        # the other tables keep the order of the page
        base[t] = [[plain(v, True) for v in row] for row in rows]
    duck.close()
    return types, base


def plain(v, table=False):
    """one value for the same thing on every engine: money as a number with cents (as a text in a table), a date as a text, true as 1 (true in a table)"""
    if isinstance(v, bool):
        return v if table else int(v)
    if isinstance(v, datetime.datetime):
        return v.strftime('%Y-%m-%d %H:%M:%S')
    if isinstance(v, datetime.date):
        return v.isoformat()
    if isinstance(v, D):
        return format(v.quantize(D('0.01')), 'f') if table else float(round(v, 2))
    if isinstance(v, float):
        return float(round(D(repr(v)), 2))
    return v


def apply(types, base, patch):
    """the tables of one set. shared/js/sql-lab.js has the same function, and dev/practice-test.js compares the results."""
    t = copy.deepcopy(base)
    for name, steps in patch.items():
        cols = [c for c, _ in types[name]]
        for op, v in steps:
            if op == 'add':
                t[name] += [list(r) for r in v]
                for r in v:
                    assert len(r) == len(cols), (name, r)
            elif op == 'cut':
                n = len(t[name])
                t[name] = [r for r in t[name] if r[0] not in v]
                assert len(t[name]) < n, ('nothing to cut', name, v)
            else:
                where, new = v
                hit = [r for r in t[name] if all(r[cols.index(c)] == x for c, x in where.items())]
                assert len(hit) == 1, ('an edit has to meet one row', name, where, len(hit))
                for c, x in new.items():
                    hit[0][cols.index(c)] = x
    return t


def lit(v):
    return 'NULL' if v is None else str(v).lower() if isinstance(v, bool) else str(v) if isinstance(v, int) else "'" + str(v).replace("'", "''") + "'"


def script(types, tables, names, engine, constraint):
    """SQLite has no decimal type. Money is REAL there, so 5.00 / 2 is 2.5 and not 2."""
    out = []
    for n in names:
        parts = ['%s %s' % (c, 'REAL' if engine == 'sqlite' and y.startswith('DECIMAL') else y) for c, y in types[n]]
        parts += [KEYS[n]] if n in KEYS else []
        parts += [constraint[n]] if n in constraint else []
        out.append('CREATE TABLE %s (%s);' % (n, ', '.join(parts)))
        if tables[n]:
            out.append('INSERT INTO %s VALUES %s;' % (n, ', '.join('(' + ', '.join(lit(v) for v in r) + ')' for r in tables[n])))
    return '\n'.join(out)


def split_part(text, sep, n):
    """like PostgreSQL and DuckDB. The page has the same function in shared/js/sql-worker.js."""
    if text is None or sep is None or n is None:
        return None
    if n == 0:
        raise ValueError('field position must not be zero')
    parts = text.split(sep) if sep else [text]
    i = n - 1 if n > 0 else len(parts) + n
    return parts[i] if 0 <= i < len(parts) else ''


# ------------------------------------------------------------------------------------------------------------ one run
class Lab:
    def __init__(self, eng):
        self.e, self.name = eng, eng.name
        if eng.name == 'sqlite':
            eng.con.create_function('split_part', 3, split_part, deterministic=True)

    def tables(self, types, tables, names, constraint):
        for n in list(types):
            self.e.run('DROP TABLE IF EXISTS ' + n)
        for st in engines.split_statements(script(types, tables, names, self.name, constraint)):
            self.e.run(st)

    def query(self, sql):
        r = self.e.run(sql)
        return {'cols': [c.lower() for c in r.cols], 'rows': [[plain(v) for v in row] for row in r.rows]}

    def change(self, sql, check, times, may_fail):
        """run the statements like the page does: stop at the first error and roll back an open transaction, then read the table"""
        failed = None
        for _ in range(times):
            for st in engines.split_statements(sql):
                try:
                    self.e.run(st)
                except Exception as e:
                    failed = engines.error_text(e)
                    break
        try:
            self.e.run('ROLLBACK')
        except Exception:
            pass
        assert not failed or may_fail, failed
        out = self.query(check)
        if failed and self.name == 'sqlite':
            out['failed'] = failed
        return out

    def plan(self, sql, index):
        for t, (name, col) in index.items():
            self.e.run('CREATE INDEX IF NOT EXISTS %s ON %s (%s)' % (name, t, col))
        return [r[3] for r in self.e.run('EXPLAIN QUERY PLAN ' + sql.rstrip().rstrip(';')).rows]


def same(a, b):
    def f(rs):
        return sorted(json.dumps([None if v is None else round(float(v), 2) if isinstance(v, (int, float)) else v for v in r]) for r in rs)
    return f(a) == f(b)


def ordered(rows, cols, order):
    """rows stand in the order of the question, with NULL last"""
    for a, b in zip(rows, rows[1:]):
        for c, way in order:
            x, y = a[cols.index(c)], b[cols.index(c)]
            if x == y:
                continue
            if x is None or (y is not None and ((x > y) if way == 'asc' else (x < y))):
                return False
            break
    return True


def uses_index(plan):
    return any(p.startswith('SEARCH') and 'INDEX' in p for p in plan) and not any(p.startswith('SCAN') for p in plan)


# ------------------------------------------------------------------------------------------------------------ all rounds
def solutions():
    d = json.loads(subprocess.check_output(['node', str(HERE / 'dump_sql.js')]))
    return {s['id']: s for s in d['scenes'] if s['type'] == 'challenge'}, set(d['paper'])


def record(labs, only=None):
    types, base = world()
    (course, paper), problems, out = solutions(), [], {}
    assert set(course) == set(practice.ROUNDS) | paper and not set(practice.ROUNDS) & paper, ('a round is in practice.py, or js/config.js says why it stays on paper', set(course) ^ (set(practice.ROUNDS) | paper))
    for rid, r in practice.ROUNDS.items():
        if only and rid not in only:
            continue
        sc, names, order = course[rid], r['tables'], r.get('order', [])
        check = r.get('check')
        sol = sc['sol']
        if check:       # the last statement of the solution reads the table, and here the page does that
            stm = engines.split_statements(sol)
            sol = ';\n'.join(stm[:-1]) + ';'
        ref = r.get('ref') or sol
        sets = [dict(key='base', name='The tables on this page', why=r['base'], patch={})] + r['sets']
        tables = {s['key']: apply(types, {n: base[n] for n in names}, s['patch']) for s in sets}

        def go(lab, sql, s):
            lab.tables(types, tables[s['key']], names, s.get('constraint', {}))
            if check:
                return lab.change(sql, check, s.get('times', 1), s['key'] != 'base')
            return lab.query(engines.split_statements(sql)[0])

        expect, cols = {}, None
        for s in sets:
            got = {n: go(labs[n], sol, s) for n in ('duckdb', 'postgres')}
            got['sqlite'] = go(labs['sqlite'], ref, s)
            a = got['duckdb']
            cols = cols or a['cols']
            for n, g in got.items():
                if g['cols'] != cols:
                    problems.append('%s %s: columns %s on %s, %s on duckdb' % (rid, s['key'], g['cols'], n, cols))
                elif not same(a['rows'], g['rows']):
                    problems.append('%s %s: the solution gives %s on %s and %s on duckdb' % (rid, s['key'], g['rows'], n, a['rows']))
                elif not ordered(g['rows'], cols, order):
                    problems.append('%s %s: the solution is not in the order of the question on %s' % (rid, s['key'], n))
            expect[s['key']] = a['rows']
        shown = [[None if v == 'NULL' else v for v in row] for row in sc['res']['rows']]
        if [c for c in sc['res']['cols']] == cols and not same([[num(v) for v in row] for row in shown], expect['base']):
            problems.append('%s: the result on the page is not the recorded one: %s against %s' % (rid, shown, expect['base']))

        ready, caught = [], {s['key']: [] for s in sets[1:]}
        for name, sql in r['ready']:
            text = sql or sol
            res = {s['key']: go(labs['sqlite'], text, s) for s in sets}
            engines_ok = ['sqlite']
            for n in ('duckdb', 'postgres'):
                try:
                    if all(same(go(labs[n], text, s)['rows'], res[s['key']]['rows']) for s in sets):
                        engines_ok.append(n)
                except Exception:
                    try:
                        labs[n].e.run('ROLLBACK')
                    except Exception:
                        pass
            bad = []
            for s in sets:
                k = s['key']
                ok = len(res[k]['cols']) == len(cols) and same(res[k]['rows'], expect[k]) and ordered(res[k]['rows'], res[k]['cols'], order)
                ok = ok and (not res[k].get('failed') or bool(s.get('constraint')))        # a job that stops with an error is not done, even when the rows look right
                if not ok:
                    bad.append(k)
            item = {'name': name, 'sql': text, 'rows': {k: v['rows'] for k, v in res.items()}, 'bad': bad}
            if [v['cols'] for v in res.values()][0] != cols:
                problems.append('%s, "%s": columns %s, wanted %s' % (rid, name, res['base']['cols'], cols))
            if engines_ok == ['sqlite', 'duckdb', 'postgres']:
                item['all'] = 1
            stopped = {k: v['failed'] for k, v in res.items() if v.get('failed')}
            if stopped:
                item['failed'] = stopped          # the statements stopped there, and the table shows what was left
            if r.get('index'):
                labs['sqlite'].tables(types, tables['base'], names, {})
                item['plan'] = labs['sqlite'].plan(text, r['index'])
            fine = not bad and (not r.get('index') or uses_index(item['plan']))
            item['right'] = fine
            if not bad and not fine:
                item['why'] = 'plan'
            if 'base' not in bad:
                for k in bad:
                    caught[k].append(name)
            ready.append(item)
        if not any(x['right'] for x in ready):
            problems.append(rid + ': no ready query is right')
        if all(x['right'] for x in ready):
            problems.append(rid + ': no ready query is wrong')
        for k, who in caught.items():
            if not who:
                problems.append('%s: the changed tables "%s" catch no query that is right on the page' % (rid, k))
        for k in expect:
            if k != 'base' and not check and same(expect[k], expect['base']) and not caught[k]:
                problems.append('%s %s: nothing changes and nobody is caught' % (rid, k))
        o = {'tables': names, 'cols': cols, 'ref': ref, 'sets': [pack(s) for s in sets], 'expect': expect, 'ready': ready}
        for k in ('says', 'check', 'dec', 'index', 'dates'):
            if r.get(k):
                o[k] = r[k]
        if order:
            o['order'] = order
        if r.get('ref'):
            o['own'] = 1          # the page shows this text beside the solution of the course
        first = (sc.get('starter') or '').split('\n')[0]
        o['start'] = (first + '\n' if first.startswith('--') else '') + 'SELECT * FROM ' + names[0] + ';'
        out[rid] = o
    return dict(types=types, base=base, keys=KEYS, rounds=out), problems


def num(v):
    try:
        return float(v)
    except (TypeError, ValueError):
        return {'true': 1, 'false': 0}.get(v, v)


def pack(s):
    o = {'key': s['key'], 'name': s['name'], 'why': s['why']}
    if s['patch']:
        o['patch'] = {t: [[op, list(v)] for op, v in steps] for t, steps in s['patch'].items()}
    for k in ('times', 'constraint'):
        if s.get(k):
            o[k] = s[k]
    return o


def functions(labs):
    """SQLite has no split_part and no date_diff, and the page adds them. This records what the real ones return, and which queries PostgreSQL refuses, for dev/practice-test.js."""
    out = {'split_part': [], 'date_diff': [], 'postgres': []}
    for text, sep, n in [('ana@example.com', '@', 1), ('ana@example.com', '@', 2), ('ana@example.com', '@', 3), ('ana@example.com', '@', -1), ('a-b-c', '-', -2), ('a-b-c', '-', -4), ('abc', '@', 1), ('abc', '@', 2),
                         ('', '@', 1), ('a@@b', '@', 2), ('a--b--c', '--', 3), (None, '@', 2), ('Ünï@côdé', '@', 2)]:
        got = {e: labs[e].e.run('SELECT split_part(%s, %s, %d)' % ('CAST(NULL AS VARCHAR)' if text is None else lit(text), lit(sep), n)).rows[0][0] for e in ('duckdb', 'postgres')}
        assert got['duckdb'] == got['postgres'], (text, sep, n, got)
        out['split_part'].append([text, sep, n, got['duckdb']])
    pairs = [('2026-03-01', '2026-03-05'), ('2026-03-05', '2026-03-01'), ('2026-03-04 23:50:00', '2026-03-05 00:10:00'), ('2026-01-05', '2026-03-01 02:15:00'), ('2026-03-02 12:00:00', '2026-03-02 12:30:01'),
             ('2025-12-31 23:59:59', '2026-01-01 00:00:00'), ('2026-03-01', '2026-03-02'), ('2024-02-28', '2024-03-01'), ('2026-03-02 10:59:59', '2026-03-02 11:00:00')]
    for a, b in pairs:
        for u in ('day', 'hour', 'minute', 'second', 'month', 'year'):
            out['date_diff'].append([u, a, b, labs['duckdb'].e.run("SELECT date_diff('%s', TIMESTAMP '%s', TIMESTAMP '%s')" % (u, a, b)).rows[0][0]])
    types, base = world()
    labs['postgres'].tables(types, base, ['orders', 'customers'], {})
    for sql in practice.STRICT:
        try:
            labs['postgres'].e.run(sql)
            said = ''
        except Exception as e:
            said = engines.error_text(e).split('\n')[0]
        assert not said or 'must appear in the GROUP BY clause' in said or 'does not exist' in said, (sql, said)
        out['postgres'].append([sql, said])
    out['merge_dup'] = [[labs['duckdb'].e.version] + twice(labs['duckdb'], order) for order in ((57.50, 58.00), (58.00, 57.50))]
    return out


def twice(lab, values):
    """A MERGE whose source has two rows for one key, for the screen "Two source rows with one key". The course recorded DuckDB 2.0.0, which refuses the statement. This is what the DuckDB of this recorder does."""
    run = lab.e.run
    run('CREATE OR REPLACE TABLE md_day (store_id INTEGER, day DATE, revenue DECIMAL(10,2), PRIMARY KEY (store_id, day))')
    run('CREATE OR REPLACE TABLE md_in (store_id INTEGER, day DATE, revenue DECIMAL(10,2))')
    run("INSERT INTO md_day VALUES (1, DATE '2026-03-02', 12.00)")
    for v in values:
        run("INSERT INTO md_in VALUES (1, DATE '2026-03-02', %.2f)" % v)
    try:
        run('MERGE INTO md_day AS t USING md_in AS s ON t.store_id = s.store_id AND t.day = s.day WHEN MATCHED THEN UPDATE SET revenue = s.revenue WHEN NOT MATCHED THEN INSERT (store_id, day, revenue) VALUES (s.store_id, s.day, s.revenue)')
        said = 'no error'
    except Exception as e:
        said = engines.error_text(e).split('\n')[0]
    rows = run('SELECT revenue FROM md_day').rows
    run('DROP TABLE md_day')
    run('DROP TABLE md_in')
    return ['%.2f' % values[0], said, [str(r[0]) for r in rows]]


def main():
    only = [a for a in sys.argv[1:] if not a.startswith('--')]
    pg = engines.PgServer()
    try:
        labs = {'duckdb': Lab(engines.DuckEngine()), 'sqlite': Lab(engines.SqliteEngine()), 'postgres': Lab(engines.PgEngine(pg.start()))}
        out, problems = record(labs, only)
        fn = functions(labs)
        meta = {n: l.e.version for n, l in labs.items()}
        labs['postgres'].e.close()
    finally:
        pg.stop()
    for p in problems:
        print('PROBLEM:', p)
    n = sum(len(r['sets']) for r in out['rounds'].values())
    print('%d rounds, %d versions of the tables, %d queries to choose from, %d of them right' % (
        len(out['rounds']), n, sum(len(r['ready']) for r in out['rounds'].values()), sum(x['right'] for r in out['rounds'].values() for x in r['ready'])))
    if problems:
        sys.exit(1)
    if only:
        for rid, r in out['rounds'].items():
            for x in r['ready']:
                print(rid, '|', x['name'], '| right' if x['right'] else '| wrong on ' + (', '.join(x['bad']) or 'the plan'), '' if x.get('all') else '| SQLite only', x.get('failed', ''), x.get('plan', ''))
        return
    f, g = HERE.parent / 'js' / 'practice.js', HERE / 'practice-functions.json'
    if '--check' in sys.argv:
        old = json.loads(f.read_text().split('LAB.practice = ', 1)[1].rstrip().rstrip(';'))
        old.pop('meta')
        assert old == json.loads(json.dumps(out)), 'js/practice.js is not what the engines return today'
        assert json.loads(g.read_text()) == json.loads(json.dumps(fn)), 'practice-functions.json is not what the engines return today'
        print('js/practice.js is current:', meta)
        return
    meta.update(sqljs=SQLJS, date=datetime.date.today().isoformat())
    c = lambda x: json.dumps(x, ensure_ascii=False, separators=(',', ':'))
    body = '{\n"meta":' + c(meta) + ',\n"keys":' + c(out['keys']) + ',\n"types":{\n' + ',\n'.join(c(k) + ':' + c(v) for k, v in out['types'].items()) + '\n},\n"base":{\n' + \
           ',\n'.join(c(k) + ':' + c(v) for k, v in out['base'].items()) + '\n},\n"rounds":{\n' + ',\n'.join(c(k) + ':{\n' + ',\n'.join(c(a) + ':' + c(b) for a, b in v.items()) + '\n}' for k, v in out['rounds'].items()) + '\n}\n}'
    assert json.loads(body)['rounds'] == json.loads(json.dumps(out['rounds']))
    f.write_text('/* Generated by python3 sql/verify/capture_practice.py from sql/verify/practice.py. Do not edit by hand.\n   The coding rounds that run in the browser. A coding round loads this file when you open it. */\nwindow.LAB = window.LAB || {};\nLAB.practice = ' + body + ';\n')
    g.write_text('{\n' + ',\n'.join(c(k) + ':[\n' + ',\n'.join(c(x) for x in v) + '\n]' for k, v in fn.items()) + '\n}\n')
    print('wrote %s (%d KB)' % (f.relative_to(ROOT), f.stat().st_size // 1024))


if __name__ == '__main__':
    main()
