"""The coding round of the data migration course: write the comparison of a source table and a target table. The result lists every key that is missing, extra, changed or repeated.
The checker does not read your code. It works out the right answer in plain Python from the rows and compares. It also runs four broken solutions on purpose."""
import duckdb


# ---- the solution ------------------------------------------------------------------------------------------------------------------------------------
def diff_tables(con, source, target, key):
    """Both tables have the same columns. Returns [(key, problem)], sorted by key.
    The problem is 'missing' (the key is in source only), 'extra' (in target only),
    'changed' (in both, and any column differs: a NULL on one side and a value on the
    other is a change, a NULL on both sides is not) or 'duplicate' (the key is in
    target more than once)."""
    cols = [c[0] for c in con.execute('DESCRIBE %s' % source).fetchall() if c[0] != key]
    differs = ' OR '.join('s.%s IS DISTINCT FROM t.%s' % (c, c) for c in cols)
    sql = """SELECT coalesce(s.{k}, t.{k}) AS k,
       CASE WHEN t.{k} IS NULL THEN 'missing'
            WHEN s.{k} IS NULL THEN 'extra'
            ELSE 'changed' END AS problem
FROM {s} s FULL OUTER JOIN {t} t ON s.{k} = t.{k}
WHERE t.{k} IS NULL OR s.{k} IS NULL OR {d}
UNION ALL
SELECT {k}, 'duplicate' FROM {t} GROUP BY {k} HAVING count(*) > 1
ORDER BY 1, 2""".format(k=key, s=source, t=target, d=differs)
    return [tuple(r) for r in con.execute(sql).fetchall()]
# ---- end of the solution


# ---- the checker -------------------------------------------------------------------------------------------------------------------------------------
SOURCE = [(1, 'Anna', 10, None), (2, 'Ben', 20, 'x'), (3, 'Carl', 30, 'y'), (4, 'Dora', 40, 'z'), (5, 'Emil', 50, None), (6, 'Fay', 60, 'w'),
          (8, 'Gus', 80, None), (9, 'Hana', 90, None), (10, 'Ivo', 100, 'b'), (11, 'Jan', 110, 'c'), (12, 'Mia ', 120, 'd')]
TARGET = [(1, 'Anna', 10, None), (2, 'Ben', 20, 'x'), (4, 'Dora', 40, 'z'), (5, 'Emil', 55, None), (6, 'Fay', 60, 'w'), (7, 'Nils', 70, 'v'),
          (8, 'Gus', 80, None), (9, 'Hana', 90, 'a'), (10, 'Ivo', 100, None), (11, 'Jan', 110, 'c'), (11, 'Jan', 110, 'c'), (12, 'Mia', 120, 'd')]
WANT = [(3, 'missing'), (5, 'changed'), (7, 'extra'), (9, 'changed'), (10, 'changed'), (11, 'duplicate'), (12, 'changed')]


def fresh(source=SOURCE, target=TARGET):
    con = duckdb.connect(':memory:')
    for name, rows in (('source', source), ('target', target)):
        con.execute('CREATE TABLE %s (id INTEGER, name VARCHAR, amount INTEGER, note VARCHAR)' % name)
        con.executemany('INSERT INTO %s VALUES (?, ?, ?, ?)' % name, rows)
    return con


def expected(source=SOURCE, target=TARGET):
    """The answer in plain Python: dictionaries, no SQL."""
    s = {r[0]: r for r in source}
    count = {}
    for r in target:
        count[r[0]] = count.get(r[0], 0) + 1
    t = {r[0]: r for r in target}
    out = [(k, 'missing') for k in s if k not in t] + [(k, 'extra') for k in t if k not in s]
    out += [(k, 'changed') for k in s if k in t and s[k] != t[k]] + [(k, 'duplicate') for k, n in count.items() if n > 1]
    return sorted(out)


def check(fn):
    """Run fn and compare with the answer in plain Python. Returns a list of (what was checked, None when it is right, or what went wrong). The whole list comes last."""
    out = []
    try:
        got = fn(fresh(), 'source', 'target', 'id')
    except Exception as e:                                                       # noqa: BLE001
        return [('the run on two tables of 11 and 12 rows', 'raised %s: %s' % (type(e).__name__, e))]
    by = {}
    for k, p in got:
        by.setdefault(p, []).append(k)
    for what, p, want in (('a key that is only in the source is missing', 'missing', [3]), ('a key that is only in the target is extra', 'extra', [7]), ('a key that is twice in the target is a duplicate', 'duplicate', [11])):
        out.append((what, None if by.get(p) == want else '%s: got %s, want %s' % (p, by.get(p), want)))
    out.append(('a change in any column is found (an amount, a trailing blank)', None if {5, 12} <= set(by.get('changed', [])) else 'changed: got %s, and %s is missing from it' % (by.get('changed'), sorted({5, 12} - set(by.get('changed', []))))))
    out.append(('a NULL against a value is a change, in both directions', None if {9, 10} <= set(by.get('changed', [])) else 'changed: got %s, and %s is missing from it' % (by.get('changed'), sorted({9, 10} - set(by.get('changed', []))))))
    out.append(('a NULL against a NULL is no change', None if 8 not in [k for k, _ in got] else 'key 8 is reported'))
    same = fn(fresh(SOURCE, SOURCE), 'source', 'target', 'id')
    out.append(('two equal tables give an empty list', None if same == [] else 'got %s' % same[:3]))
    con = fresh()
    fn(con, 'source', 'target', 'id')
    out.append(('the tables are not changed', None if sorted(con.execute('SELECT * FROM target').fetchall(), key=str) == sorted(TARGET, key=str) and sorted(con.execute('SELECT * FROM source').fetchall(), key=str) == sorted(SOURCE, key=str) else 'a table changed'))
    out.append(('the whole list is right', None if [tuple(x) for x in got] == WANT else 'got %s, want %s' % (got, WANT)))
    return out


# ---- four wrong solutions ---------------------------------------------------------------------------------------------------------------------------
def _query(con, source, target, key, differs, join='FULL OUTER', duplicates=True, cols=None):
    cols = cols or [c[0] for c in con.execute('DESCRIBE %s' % source).fetchall() if c[0] != key]
    d = ' OR '.join(differs % (c, c) for c in cols)
    sql = """SELECT coalesce(s.{k}, t.{k}) AS k, CASE WHEN t.{k} IS NULL THEN 'missing' WHEN s.{k} IS NULL THEN 'extra' ELSE 'changed' END AS problem
FROM {s} s {j} JOIN {t} t ON s.{k} = t.{k} WHERE t.{k} IS NULL OR s.{k} IS NULL OR {d}""".format(k=key, s=source, t=target, d=d, j=join)
    if duplicates:
        sql += "\nUNION ALL SELECT {k}, 'duplicate' FROM {t} GROUP BY {k} HAVING count(*) > 1".format(k=key, t=target)
    return [tuple(r) for r in con.execute(sql + '\nORDER BY 1, 2').fetchall()]


def wrong_null_blind(con, source, target, key):
    """Looks fine. The test is s.col <> t.col, and a NULL on one side makes it unknown, so a change from NULL to a value is not a change."""
    return _query(con, source, target, key, 's.%s <> t.%s')


def wrong_no_duplicates(con, source, target, key):
    """Joins on the key and compares the columns. A key that is in the target twice with equal rows gives two equal pairs, and nothing is reported."""
    return _query(con, source, target, key, 's.%s IS DISTINCT FROM t.%s', duplicates=False)


def wrong_one_direction(con, source, target, key):
    """Starts from the source, as an EXCEPT or a LEFT JOIN does. What is only in the target is never looked at."""
    return _query(con, source, target, key, 's.%s IS DISTINCT FROM t.%s', join='LEFT')


def wrong_first_column(con, source, target, key):
    """Compares the first column after the key and trusts the rest."""
    first = [c[0] for c in con.execute('DESCRIBE %s' % source).fetchall() if c[0] != key][:1]
    return _query(con, source, target, key, 's.%s IS DISTINCT FROM t.%s', cols=first)


if __name__ == '__main__':
    print('data: %d rows in the source, %d rows in the target, %d problems to find' % (len(SOURCE), len(TARGET), len(WANT)))
    for what, why in check(diff_tables):
        print('check: %s | %s' % (what, 'pass' if why is None else 'FAIL: ' + why))
    for fn in (wrong_null_blind, wrong_no_duplicates, wrong_one_direction, wrong_first_column):
        bad = [(w, y) for w, y in check(fn) if y]
        print('control: %s | %s' % (fn.__name__.replace('wrong_', '').replace('_', ' '), 'FAIL: ' + bad[0][0] + ': ' + bad[0][1] if bad else 'passed, and it should not have'))
    print('result: %s' % diff_tables(fresh(), 'source', 'target', 'id'))
