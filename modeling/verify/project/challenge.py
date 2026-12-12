"""The coding round of the modeling course. Build a type 2 customer dimension from the log of tier changes, then apply a batch of new changes to it.
A dimension version is valid from `valid_from` up to, but not including, `valid_to`. The current version ends on 9999-12-31.
The checker looks at the table, not at the SQL: it builds the right answer in plain Python and compares, so any correct solution passes."""
import datetime

import brewlib

END = datetime.date(9999, 12, 31)

# ---- the solution: build once, then apply each batch ----------------------------------------------------------------
BUILD = """
CREATE OR REPLACE TABLE dim_customer_scd AS
SELECT customer_id, tier, changed_on AS valid_from,
       coalesce(lead(changed_on) OVER w, DATE '9999-12-31') AS valid_to,
       lead(changed_on) OVER w IS NULL AS is_current
FROM (SELECT DISTINCT customer_id, tier, changed_on FROM customer_tier_log)
WINDOW w AS (PARTITION BY customer_id ORDER BY changed_on)
"""

APPLY = [
    """
CREATE OR REPLACE TEMP TABLE changes AS
SELECT DISTINCT i.customer_id, i.tier, i.changed_on
FROM incoming i
JOIN dim_customer_scd d ON d.customer_id = i.customer_id AND d.is_current
WHERE i.tier <> d.tier AND i.changed_on > d.valid_from
""",
    """
UPDATE dim_customer_scd SET valid_to = c.changed_on, is_current = false
FROM changes c
WHERE dim_customer_scd.customer_id = c.customer_id AND dim_customer_scd.is_current
""",
    """
INSERT INTO dim_customer_scd
SELECT customer_id, tier, changed_on, DATE '9999-12-31', true FROM changes
""",
]
# ---- end of the solution ---------------------------------------------------------------------------------------------

# The follow-up: two changes of one customer in one batch, or a change that arrives late. Rebuild the customers of the batch from the log.
REBUILD = [
    """
INSERT INTO customer_tier_log
SELECT DISTINCT i.customer_id, i.tier, i.changed_on FROM incoming i
WHERE NOT EXISTS (SELECT 1 FROM customer_tier_log l WHERE l.customer_id = i.customer_id AND l.changed_on = i.changed_on AND l.tier = i.tier)
""",
    """
DELETE FROM dim_customer_scd WHERE customer_id IN (SELECT customer_id FROM incoming)
""",
    """
INSERT INTO dim_customer_scd
SELECT customer_id, tier, changed_on, coalesce(lead(changed_on) OVER w, DATE '9999-12-31'), lead(changed_on) OVER w IS NULL
FROM (SELECT customer_id, tier, changed_on, lag(tier) OVER (PARTITION BY customer_id ORDER BY changed_on) AS previous_tier
      FROM customer_tier_log WHERE customer_id IN (SELECT customer_id FROM incoming))
WHERE previous_tier IS NULL OR previous_tier <> tier
WINDOW w AS (PARTITION BY customer_id ORDER BY changed_on)
""",
]

BATCH = """
CREATE OR REPLACE TABLE incoming AS SELECT * FROM (VALUES
  (11, 'silver', DATE '2026-04-01'),
  (11, 'silver', DATE '2026-04-01'),
  (20, 'gold',   DATE '2026-04-02'),
  (31, 'silver', DATE '2026-04-03'),
  (40, 'silver', DATE '2026-04-04')) t(customer_id, tier, changed_on)
"""
TWO = """
CREATE OR REPLACE TABLE incoming AS SELECT * FROM (VALUES
  (51, 'silver', DATE '2026-04-05'),
  (51, 'gold',   DATE '2026-04-09')) t(customer_id, tier, changed_on)
"""


def expected(log):
    """The right answer, worked out in plain Python from the log: sort by day, drop repeats of a day, drop a row that keeps the tier, close each version where the next one starts."""
    by = {}
    for cid, tier, day in sorted(set(log), key=lambda r: (r[0], r[2])):
        by.setdefault(cid, []).append((tier, day))
    out = set()
    for cid, rows in by.items():
        kept = [r for i, r in enumerate(rows) if i == 0 or r[0] != rows[i - 1][0]]
        for i, (tier, day) in enumerate(kept):
            nxt = kept[i + 1][1] if i + 1 < len(kept) else END
            out.add((cid, tier, day, nxt, i + 1 == len(kept)))
    return out


def check(con, log):
    """The problems of the dimension, as a list of sentences. An empty list is a pass."""
    rows = con.execute('SELECT customer_id, tier, valid_from, valid_to, is_current FROM dim_customer_scd').fetchall()
    got = set(rows)
    want = expected(log)
    problems = []
    if len(rows) != len(got):
        problems.append('repeated rows: %d' % (len(rows) - len(got)))
    cur = {}
    for r in rows:
        if r[4]:
            cur[r[0]] = cur.get(r[0], 0) + 1
    many = [c for c, n in cur.items() if n != 1]
    if many or set(cur) != {r[0] for r in rows}:
        problems.append('customers without exactly one current version: %d' % len(set(many) | ({r[0] for r in rows} - set(cur))))
    if got - want or want - got:
        problems.append('versions wrong or missing: %d (%d extra, %d absent)' % (len(got ^ want), len(got - want), len(want - got)))
    return problems


def run(con, statements):
    out = []
    for s in statements:
        out.append(con.execute(s).fetchall())
    return out


def counts(con):
    return con.execute('SELECT count(*), count(*) FILTER (WHERE is_current) FROM dim_customer_scd').fetchone()


def say(label, problems):
    print('%s: %s' % (label, 'pass' if not problems else 'fail (%s)' % '; '.join(problems)))


def main():
    con = brewlib.connect()
    log = lambda: [(r[0], r[1], r[2]) for r in con.execute('SELECT customer_id, tier, changed_on FROM customer_tier_log').fetchall()]

    con.execute(BUILD)
    n, c = counts(con)
    print('build: %d versions, %d of them current, for %d customers' % (n, c, con.execute('SELECT count(DISTINCT customer_id) FROM dim_customer_scd').fetchone()[0]))
    say('check after the build', check(con, log()))

    con.execute(BATCH)
    print('batch: %d rows, 1 of them an exact repeat and 1 of them keeps the tier' % con.execute('SELECT count(*) FROM incoming').fetchone()[0])
    before = counts(con)[0]
    run(con, APPLY)
    n, c = counts(con)
    print('apply: the dimension goes from %d to %d versions, %d current' % (before, n, c))
    say('check after the batch', check(con, log() + [tuple(r) for r in con.execute('SELECT * FROM incoming').fetchall()]))
    run(con, APPLY)
    n2, c2 = counts(con)
    print('apply the same batch again: %d versions, %d current, %d rows added' % (n2, c2, n2 - n))
    say('check after the second run', check(con, log() + [tuple(r) for r in con.execute('SELECT * FROM incoming').fetchall()]))

    # the follow-up: two changes of one customer in one batch
    two = [(51, 'silver', datetime.date(2026, 4, 5)), (51, 'gold', datetime.date(2026, 4, 9))]
    con2 = brewlib.connect()
    con2.execute(BUILD)
    con2.execute(TWO)
    run(con2, APPLY)
    cur = con2.execute('SELECT count(*) FROM dim_customer_scd WHERE customer_id = 51 AND is_current').fetchone()[0]
    print('two changes of customer 51 in one batch, close and insert: customer 51 has %d current versions' % cur)
    # which of the two dates closes the old version is not defined by the statement, so only what does not depend on that is printed
    say('check after close and insert on two changes', check(con2, [(r[0], r[1], r[2]) for r in con2.execute('SELECT * FROM customer_tier_log').fetchall()] + two)[:1])
    con3 = brewlib.connect()
    con3.execute(BUILD)
    con3.execute(TWO)
    run(con3, REBUILD)
    print('the same batch, rebuilding the customer from the log: customer 51 has %d versions, %d current' % tuple(con3.execute('SELECT count(*), count(*) FILTER (WHERE is_current) FROM dim_customer_scd WHERE customer_id = 51').fetchone()))
    say('check after the rebuild', check(con3, [(r[0], r[1], r[2]) for r in con3.execute('SELECT * FROM customer_tier_log').fetchall()]))
    run(con3, REBUILD)
    say('check after the rebuild runs twice', check(con3, [(r[0], r[1], r[2]) for r in con3.execute('SELECT * FROM customer_tier_log').fetchall()]))

    # does the checker refuse wrong solutions? Four ways to get the dimension wrong.
    def broken(label, sql_after):
        c4 = brewlib.connect()
        c4.execute(BUILD)
        c4.execute(BATCH)
        run(c4, APPLY)
        sql_after(c4)
        problems = check(c4, log_of(c4))
        print('control, %s: %s' % (label, 'the checker finds nothing' if not problems else 'fail (%s)' % '; '.join(problems)))

    def log_of(c):
        return [(r[0], r[1], r[2]) for r in c.execute('SELECT customer_id, tier, changed_on FROM customer_tier_log').fetchall()] + [tuple(r) for r in c.execute('SELECT * FROM incoming').fetchall()]

    broken('the old version is not closed', lambda c: c.execute("UPDATE dim_customer_scd SET valid_to = DATE '9999-12-31', is_current = true WHERE customer_id = 11"))
    broken('the end date is the day before the next version', lambda c: c.execute("UPDATE dim_customer_scd SET valid_to = valid_to - 1 WHERE valid_to < DATE '9999-12-31'"))
    broken('a change that keeps the tier makes a version', lambda c: c.execute("INSERT INTO dim_customer_scd VALUES (20, 'gold', DATE '2026-04-02', DATE '9999-12-31', true)"))
    broken('the second run inserts the batch again', lambda c: run(c, ["INSERT INTO dim_customer_scd SELECT customer_id, tier, changed_on, DATE '9999-12-31', true FROM incoming WHERE customer_id = 31"]))


if __name__ == '__main__':
    main()
