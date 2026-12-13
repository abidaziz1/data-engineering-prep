"""The coding round of the data quality course: write a gate. Given a table and a list of rules, split the rows into an ok table and a quarantine table, count what each rule found, and stop the run
when too many rows are bad. The checker does not read your code. It works out the right answer in plain Python from the rows and compares. It also runs four broken solutions on purpose."""
import duckdb


class GateStop(Exception):
    """Raised when the share of quarantined rows is above stop_share."""


# ---- the solution ------------------------------------------------------------------------------------------------------------------------------------
def run_gate(con, table, rules, stop_share):
    """rules: (name, severity, SQL that is true for a bad row). A NULL answer counts as bad.
    Makes <table>_ok (no error rule failed) and <table>_quarantine (an error rule failed, plus a column reasons).
    Returns [(name, severity, failing rows)] and raises GateStop when more than stop_share of the rows are quarantined."""
    flags = ', '.join('coalesce(%s, true) AS f%d' % (sql, i) for i, (name, sev, sql) in enumerate(rules))
    con.execute('CREATE OR REPLACE TEMP TABLE _flags AS SELECT *, %s FROM %s' % (flags, table))
    errors = [i for i, r in enumerate(rules) if r[1] == 'error']
    bad = ' OR '.join('f%d' % i for i in errors) or 'false'
    cols = ', '.join(c[0] for c in con.execute('DESCRIBE %s' % table).fetchall())
    why = ', '.join("CASE WHEN f%d THEN '%s' END" % (i, rules[i][0]) for i in errors)
    con.execute('CREATE OR REPLACE TABLE %s_ok AS SELECT %s FROM _flags WHERE NOT (%s)' % (table, cols, bad))
    con.execute("CREATE OR REPLACE TABLE %s_quarantine AS SELECT %s, concat_ws(',', %s) AS reasons FROM _flags WHERE %s" % (table, cols, why, bad))
    results = [(name, sev, con.execute('SELECT count(*) FROM _flags WHERE f%d' % i).fetchone()[0]) for i, (name, sev, sql) in enumerate(rules)]
    total, out = con.execute('SELECT count(*) FROM %s' % table).fetchone()[0], con.execute('SELECT count(*) FROM %s_quarantine' % table).fetchone()[0]
    if total and out / total > stop_share:
        raise GateStop('%d of %d rows quarantined' % (out, total))
    return results
# ---- end of the solution


# ---- the checker -------------------------------------------------------------------------------------------------------------------------------------
RULES = [('amount_positive', 'error', 'amount <= 0'), ('status_known', 'error', "status NOT IN ('paid', 'void')"), ('store_present', 'warn', 'store IS NULL')]
PY = {'amount_positive': lambda r: r['amount'] is None or r['amount'] <= 0, 'status_known': lambda r: r['status'] is None or r['status'] not in ('paid', 'void'), 'store_present': lambda r: r['store'] is None}


def rows():
    out = []
    for i in range(1, 41):
        out.append({'id': i, 'amount': None if i == 5 else 0 if i in (9, 15) else -3 if i == 13 else 100 + i,
                    'status': None if i == 7 else 'void' if i == 11 else 'refund?' if i == 15 else 'paid', 'store': None if i in (9, 21) else 1 + i % 3})
    return out


def fresh():
    con = duckdb.connect(':memory:')
    con.execute('CREATE TABLE orders_in (id INTEGER, amount INTEGER, status VARCHAR, store INTEGER)')
    con.executemany('INSERT INTO orders_in VALUES (?, ?, ?, ?)', [(r['id'], r['amount'], r['status'], r['store']) for r in rows()])
    return con


def expected():
    data = rows()
    quarantined = {r['id']: ','.join(n for n, s, _ in RULES if s == 'error' and PY[n](r)) for r in data if any(s == 'error' and PY[n](r) for n, s, _ in RULES)}
    return [(n, s, sum(1 for r in data if PY[n](r))) for n, s, _ in RULES], quarantined, {r['id'] for r in data} - set(quarantined)


def check(fn):
    """Run fn on the table and compare with the answer in plain Python. Returns a list of (what was checked, None when it is right, or what went wrong)."""
    want_results, want_q, want_ok = expected()
    con = fresh()
    out = []
    try:
        got = fn(con, 'orders_in', RULES, 0.14)
        out.append(('the results of the three rules', None if [tuple(x) for x in got] == want_results else 'got %s, want %s' % (got, want_results)))
    except Exception as e:
        return [('the run with a stop share of 14%', 'raised %s: %s' % (type(e).__name__, e))]
    ok = {r[0] for r in con.execute('SELECT id FROM orders_in_ok').fetchall()}
    q = {r[0]: r[1] for r in con.execute('SELECT id, reasons FROM orders_in_quarantine').fetchall()}
    n_ok, n_q = con.execute('SELECT count(*) FROM orders_in_ok').fetchone()[0], con.execute('SELECT count(*) FROM orders_in_quarantine').fetchone()[0]
    out.append(('every row lands in exactly one table', None if n_ok + n_q == 40 and ok | set(q) == set(range(1, 41)) and not ok & set(q) else '%d in ok, %d in quarantine, %d rows missing' % (n_ok, n_q, 40 - len(ok | set(q)))))
    out.append(('only the rows of an error rule are quarantined', None if set(q) == set(want_q) else 'quarantined %s, want %s' % (sorted(q), sorted(want_q))))
    out.append(('a row that fails a warning only stays in ok', None if 21 in ok else 'row 21 is not in ok'))
    out.append(('the reasons name every error rule that failed', None if q == want_q else 'reasons %s, want %s' % ({k: q[k] for k in sorted(q)}, want_q)))
    try:
        fn(fresh(), 'orders_in', RULES, 0.10)
        out.append(('12.5% quarantined stops a gate that allows 10%', 'the run did not stop'))
    except GateStop:
        out.append(('12.5% quarantined stops a gate that allows 10%', None))
    except Exception as e:
        out.append(('12.5% quarantined stops a gate that allows 10%', 'raised %s' % type(e).__name__))
    con2 = fresh()
    fn(con2, 'orders_in', RULES, 0.14)
    n1 = con2.execute('SELECT count(*) FROM orders_in_quarantine').fetchone()[0]
    fn(con2, 'orders_in', RULES, 0.14)
    out.append(('a second run gives the same tables', None if n1 == con2.execute('SELECT count(*) FROM orders_in_quarantine').fetchone()[0] == len(want_q) else 'the second run changed the quarantine'))
    return out


# ---- four wrong solutions ---------------------------------------------------------------------------------------------------------------------------
def wrong_not_null_safe(con, table, rules, stop_share):
    """Looks fine. The rule says NOT (amount <= 0), and for a NULL amount that is unknown, so the row lands in neither table."""
    errors = [r for r in rules if r[1] == 'error']
    bad = ' OR '.join('(%s)' % r[2] for r in errors)
    cols = ', '.join(c[0] for c in con.execute('DESCRIBE %s' % table).fetchall())
    con.execute('CREATE OR REPLACE TABLE %s_ok AS SELECT %s FROM %s WHERE NOT (%s)' % (table, cols, table, bad))
    con.execute("CREATE OR REPLACE TABLE %s_quarantine AS SELECT %s, '' AS reasons FROM %s WHERE %s" % (table, cols, table, bad))
    return [(n, s, con.execute('SELECT count(*) FROM %s WHERE coalesce(%s, true)' % (table, sql)).fetchone()[0]) for n, s, sql in rules]


def wrong_one_row_per_rule(con, table, rules, stop_share):
    """Writes a row to the quarantine for every rule that failed, so a row that fails two rules is there twice."""
    run_gate(con, table, rules, 1.0)
    con.execute('DELETE FROM %s_quarantine' % table)
    cols = ', '.join(c[0] for c in con.execute('DESCRIBE %s' % table).fetchall())
    for n, s, sql in rules:
        if s == 'error':
            con.execute("INSERT INTO %s_quarantine SELECT %s, '%s' FROM %s WHERE coalesce(%s, true)" % (table, cols, n, table, sql))
    return [(n, s, con.execute('SELECT count(*) FROM %s WHERE coalesce(%s, true)' % (table, sql)).fetchone()[0]) for n, s, sql in rules]


def wrong_warnings_quarantined(con, table, rules, stop_share):
    """Treats a warning like an error."""
    return run_gate(con, table, [(n, 'error', sql) for n, s, sql in rules], stop_share)


def wrong_stop_on_hits(con, table, rules, stop_share):
    """Compares the number of failed rules, not the number of bad rows, with the stop share. Row 15 fails two rules and is counted twice."""
    res = run_gate(con, table, rules, 1.0)
    total = con.execute('SELECT count(*) FROM %s' % table).fetchone()[0]
    if sum(n for name, sev, n in res if sev == 'error') / total > stop_share:
        raise GateStop('too many hits')
    return res


if __name__ == '__main__':
    want_results, want_q, want_ok = expected()
    print('data: 40 rows, %d of them fail an error rule (%.1f%%), %d fail a warning only, %d rule hits on error rules' % (len(want_q), 100.0 * len(want_q) / 40, sum(1 for i in want_ok if PY['store_present'](rows()[i - 1])), sum(n for name, s, n in want_results if s == 'error')))
    for what, why in check(run_gate):
        print('check: %s | %s' % (what, 'pass' if why is None else 'FAIL: ' + why))
    for fn in (wrong_not_null_safe, wrong_one_row_per_rule, wrong_warnings_quarantined, wrong_stop_on_hits):
        bad = [(w, y) for w, y in check(fn) if y]
        print('control: %s | %s' % (fn.__name__.replace('wrong_', '').replace('_', ' '), 'FAIL: ' + bad[0][0] + ': ' + bad[0][1] if bad else 'passed, and it should not have'))
    con = fresh()
    res = run_gate(con, 'orders_in', RULES, 0.14)
    print('result: %s' % res)
    print('quarantine: %s' % con.execute('SELECT id, reasons FROM orders_in_quarantine ORDER BY id').fetchall())
