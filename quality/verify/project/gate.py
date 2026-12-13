"""Mission 2: checks in a pipeline. Nine rules on the feed, a split of the rows into published and quarantined, a circuit breaker, and three checks of a whole run
(volume, freshness, drift). The last part breaks a clean table one way at a time to see whether each rule notices. Nothing is timed."""
import bisect
import math
import random

from brewfeed import NOW, build

con = build()
one = lambda q: con.execute(q).fetchone()[0]
OK_STATUS = "('completed', 'cancelled', 'refunded')"
EMAIL = "'^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$'"

# ---- staging: repair what can be proved, then judge the rest ---------------------------------------------------------------------------------------------
STAGE = """
CREATE OR REPLACE TABLE %(t)s AS
SELECT o.*, row_number() OVER (PARTITION BY o.order_id ORDER BY o.loaded_at) AS rn,
       CASE WHEN lower(trim(o.status)) = 'done' THEN 'completed' ELSE lower(trim(o.status)) END AS status_clean,
       p.paid_cents
FROM %(raw)s o LEFT JOIN %(pay)s p USING (order_id)"""


def rules(payment='warn'):
    """name, severity, SQL that is true for a bad row. Every rule says what it does with a NULL."""
    return [
        ('duplicate_order', 'error', 'rn > 1'),
        ('amount_positive', 'error', 'amount_cents IS NULL OR amount_cents <= 0'),
        ('status_known', 'error', 'status_clean IS NULL OR status_clean NOT IN ' + OK_STATUS),
        ('not_in_future', 'error', 'placed_at > loaded_at'),
        ('store_exists', 'error', 'store_id IS NULL OR store_id NOT IN (SELECT store_id FROM stores)'),
        ('customer_present', 'warn', "customer_id IS NULL AND channel <> 'store'"),
        ('email_format', 'warn', 'email IS NOT NULL AND NOT regexp_matches(email, %s)' % EMAIL),
        ('amount_matches_payment', payment, 'paid_cents IS NOT NULL AND amount_cents <> paid_cents'),
        ('payment_exists', 'warn', "status_clean = 'completed' AND paid_cents IS NULL"),
    ]


def judge(table, payment='warn'):
    """One flag for each rule. coalesce(..., false) turns an unknown answer into a clear one. A row with an error flag is quarantined, a row with only a warning is flagged."""
    rs = rules(payment)
    flags = ', '.join('coalesce(%s, false) AS f%d' % (sql, k) for k, (name, sev, sql) in enumerate(rs))
    err = ' OR '.join('f%d' % k for k, r in enumerate(rs) if r[1] == 'error')
    warn = ' OR '.join('f%d' % k for k, r in enumerate(rs) if r[1] == 'warn')
    con.execute('CREATE OR REPLACE TABLE judged AS SELECT *, %s FROM %s' % (flags, table))
    con.execute('ALTER TABLE judged ADD COLUMN quarantined BOOLEAN; ALTER TABLE judged ADD COLUMN flagged BOOLEAN; ALTER TABLE judged ADD COLUMN repaired BOOLEAN')
    con.execute('UPDATE judged SET quarantined = (%s), flagged = (%s), repaired = (status IS DISTINCT FROM status_clean AND status_clean IN %s)' % (err, warn, OK_STATUS))
    return rs


con.execute(STAGE % {'t': 'staged', 'raw': 'raw_orders', 'pay': 'raw_payments'})
RS = judge('staged')
total = one('SELECT count(*) FROM staged')
print('staged: %d rows, %d repaired (case, spaces, alias), %d rows left that cannot be repaired' % (total, one('SELECT count(*) FROM judged WHERE repaired'), one('SELECT count(*) FROM judged WHERE quarantined AND f2')))
for k, (name, sev, sql) in enumerate(RS):
    n = one('SELECT count(*) FROM judged WHERE f%d' % k)
    print('rule: %s | %s | failing %d | share %.2f%%' % (name, sev, n, 100.0 * n / total))

# ---- the split: published, flagged and quarantined -------------------------------------------------------------------------------------------------------
con.execute('CREATE OR REPLACE TABLE published AS SELECT * FROM judged WHERE NOT quarantined')
reasons = ', '.join("CASE WHEN f%d THEN '%s' END" % (k, r[0]) for k, r in enumerate(RS) if r[1] == 'error')
con.execute('CREATE OR REPLACE TABLE quarantine AS SELECT *, concat_ws(\',\', %s) AS reasons FROM judged WHERE quarantined' % reasons)
pub, flg, qua = one('SELECT count(*) FROM published'), one('SELECT count(*) FROM published WHERE flagged'), one('SELECT count(*) FROM quarantine')
print('split: %d rows = %d published (%d of them flagged) + %d quarantined (%.2f%%)' % (total, pub, flg, qua, 100.0 * qua / total))
print('conservation: published + quarantined = staged: %s; a row in both tables: %d' % (pub + qua == total, one('SELECT count(*) FROM published p JOIN quarantine q ON p.order_id = q.order_id AND p.loaded_at = q.loaded_at')))
for why, n in con.execute('SELECT reasons, count(*) FROM quarantine GROUP BY 1 ORDER BY 2 DESC, 1').fetchall():
    print('quarantine reason: %s | %d' % (why, n))
# what the gate did with each kind of defect that was put in (a duplicate is judged by its second row)
for defect, q, rep, fl, un in con.execute("""
    SELECT t.defect, count(*) FILTER (WHERE j.quarantined), count(*) FILTER (WHERE NOT j.quarantined AND j.repaired),
           count(*) FILTER (WHERE NOT j.quarantined AND NOT j.repaired AND j.flagged), count(*) FILTER (WHERE NOT j.quarantined AND NOT j.repaired AND NOT j.flagged)
    FROM truth t JOIN judged j USING (order_id) WHERE t.defect <> 'duplicate' OR j.rn > 1 GROUP BY t.defect ORDER BY t.defect""").fetchall():
    print('outcome: %s | injected %d | quarantined %d | repaired %d | flagged %d | published unseen %d' % (defect, q + rep + fl + un, q, rep, fl, un))
# a NULL turns the opposite of a bad row into "unknown", and a row that is unknown lands in neither table
good_wrong = one('SELECT count(*) FROM staged WHERE NOT (status_clean NOT IN %s)' % OK_STATUS)
bad_wrong = one('SELECT count(*) FROM staged WHERE status_clean NOT IN %s' % OK_STATUS)
print('trap: NOT (status_clean NOT IN ...) gives a good table of %d rows, status_clean NOT IN ... gives a bad table of %d rows, so %d of %d rows are in neither' % (good_wrong, bad_wrong, total - good_wrong - bad_wrong, total))

# ---- the circuit breaker: stop, or publish what is clean ------------------------------------------------------------------------------------------------
defective = lambda: one("SELECT count(*) FROM published WHERE rn > 1 OR (order_id IN (SELECT order_id FROM truth WHERE defect <> 'duplicate') AND NOT repaired)")
for payment in ('warn', 'error'):
    judge('staged', payment)
    con.execute('CREATE OR REPLACE TABLE published AS SELECT * FROM judged WHERE NOT quarantined')
    q = one('SELECT count(*) FROM judged WHERE quarantined')
    for stop in (0.01, 0.03, 0.05, 0.10):
        stopped = q / total > stop
        print('policy: payment rule %s | stop above %d%% | quarantined %d | share %.2f%% | decision %s | published %d | flagged %d | defective rows published %d' % (
            payment, round(stop * 100), q, 100.0 * q / total, 'STOP' if stopped else 'PUBLISH', 0 if stopped else one('SELECT count(*) FROM published'),
            0 if stopped else one('SELECT count(*) FROM published WHERE flagged'), 0 if stopped else defective()))
raw_defective = one("SELECT count(*) FROM raw_orders WHERE order_id IN (SELECT order_id FROM truth WHERE defect <> 'duplicate')") + one("SELECT count(*) FROM truth WHERE defect = 'duplicate'")
print('policy: no gate | published %d | defective rows published %d' % (total, raw_defective))
judge('staged', 'warn')

# ---- a whole run: volume, freshness, drift ----------------------------------------------------------------------------------------------------------------
daily = con.execute("""SELECT d::DATE, count(DISTINCT o.order_id) FROM generate_series(DATE '2026-01-01', DATE '2026-03-31', INTERVAL 1 DAY) t(d)
                       LEFT JOIN raw_orders o ON CAST(o.placed_at AS DATE) = d::DATE GROUP BY 1 ORDER BY 1""").fetchall()


def mean_sd(xs):
    m = sum(xs) / len(xs)
    return m, math.sqrt(sum((x - m) ** 2 for x in xs) / (len(xs) - 1))


hits = []
for k in range(28, len(daily)):                    # each day against the 28 days before it
    m, sd = mean_sd([n for _, n in daily[k - 28:k]])
    z = (daily[k][1] - m) / sd
    if abs(z) > 3:
        hits.append((str(daily[k][0]), daily[k][1], m, sd, z))
print('volume: days checked %d | days flagged %d | %s' % (len(daily) - 28, len(hits), '; '.join('%s count %d, mean %.1f, sd %.2f, z %.1f' % h for h in hits)))
k15 = 1 + next(k for k, (d, n) in enumerate(daily) if n == 0)
m1, sd1 = mean_sd([n for _, n in daily[k15 - 28:k15]])
m2, sd2 = mean_sd([n for _, n in daily[k15 - 28:k15] if n > 0])
print('volume: a day with half the orders (11) on %s | baseline with the empty day: mean %.1f, sd %.2f, z %.1f | baseline without it: mean %.1f, sd %.2f, z %.1f' % (
    daily[k15][0], m1, sd1, (11 - m1) / sd1, m2, sd2, (11 - m2) / sd2))
for feed, loaded, sla in con.execute('SELECT feed, last_loaded_at, sla_hours FROM feeds ORDER BY feed').fetchall():
    lag = (NOW - loaded).total_seconds() / 3600
    print('freshness: %s | lag %.1f hours | SLA %d | %s' % (feed, lag, sla, 'STOP' if lag > sla else 'ok'))


def psi(base, cur, bins=10):
    """Population stability index: the sum over the bins of (share now - share before) * ln(share now / share before). The bins are the quantiles of the baseline."""
    s = sorted(base)
    edges = [s[len(s) * k // bins] for k in range(1, bins)]

    def share(xs):
        c = [0] * bins
        for x in xs:
            c[bisect.bisect_right(edges, x)] += 1
        return [max(v / len(xs), 1e-4) for v in c]
    b, c = share(base), share(cur)
    return sum((cc - bb) * math.log(cc / bb) for bb, cc in zip(b, c))


rows = con.execute("SELECT channel, CAST(placed_at AS DATE) >= DATE '2026-03-25' AS last_week, amount_cents FROM staged WHERE rn = 1 AND amount_cents > 0 AND placed_at <= loaded_at").fetchall()
base = [r[2] for r in rows if not r[1]]
cur = [r[2] for r in rows if r[1]]
print('drift: baseline %d orders before 2026-03-25, current %d orders from 2026-03-25' % (len(base), len(cur)))
print('drift: mean amount %.0f before, %.0f now (%.0f%%)' % (sum(base) / len(base), sum(cur) / len(cur), 100.0 * (sum(cur) / len(cur) / (sum(base) / len(base)) - 1)))
print('drift: PSI all orders %.3f' % psi(base, cur))
for ch in ('app', 'store', 'web'):
    cb = [r[2] for r in rows if r[0] == ch and not r[1]]
    cc = [r[2] for r in rows if r[0] == ch and r[1]]
    print('drift: PSI channel %s %.3f | orders now %d | mean %.0f before, %.0f now' % (ch, psi(cb, cc, 5), len(cc), sum(cb) / len(cb), sum(cc) / len(cc)))
print('drift: rule of thumb: below 0.10 steady, 0.10 to 0.25 moderate, above 0.25 large')

# ---- how large is a PSI when nothing changed? Cut a window of the size that was seen out of the baseline at random, and measure it ---------------------------------
rng = random.Random(7)


def noise(values, size, bins, runs=2000):
    """The PSI of a random window of `size` orders against the rest of the baseline, `runs` times. Nothing changed between the two, so every value is chance."""
    got = []
    for _ in range(runs):
        s = values[:]
        rng.shuffle(s)
        got.append(psi(s[size:], s[:size], bins))
    got.sort()
    return sum(got) / runs, got[int(runs * 0.95)], 100.0 * sum(1 for v in got if v > 0.10) / runs


for name, ch in (('all orders', None), ('app', 'app'), ('store', 'store'), ('web', 'web')):
    pool = sorted(r[2] for r in rows if not r[1] and (ch is None or r[0] == ch))      # sorted, so that the same seed gives the same shuffle whatever order the query returned
    size = sum(1 for r in rows if r[1] and (ch is None or r[0] == ch))
    m, p95, above = noise(pool, size, 10 if ch is None else 5)
    print('drift: noise %s | a window of %d orders when nothing changed: mean PSI %.3f, 95th percentile %.3f, above 0.10 in %.0f%% of 2000 splits' % (name, size, m, p95, above))

# ---- do the rules notice? Break a clean table one way at a time --------------------------------------------------------------------------------------------
con.execute("""CREATE OR REPLACE TABLE clean AS SELECT * EXCLUDE (rn, status_clean, paid_cents) FROM staged
               WHERE rn = 1 AND order_id NOT IN (SELECT order_id FROM truth) AND order_id <= 600""")
con.execute('CREATE OR REPLACE TABLE clean_pay AS SELECT * FROM raw_payments WHERE order_id IN (SELECT order_id FROM clean)')
TARGET = one("SELECT min(order_id) FROM clean WHERE status = 'completed' AND order_id > 100 AND order_id IN (SELECT order_id FROM clean_pay)")
MUTATIONS = [      # rule, what is broken, the SQL that breaks one row of a copy of the clean table (m) or of its payments (p)
    ('duplicate_order', 'the same order loaded twice', 'INSERT INTO m SELECT * REPLACE (loaded_at + INTERVAL 10 MINUTE AS loaded_at) FROM m WHERE order_id = %d'),
    ('amount_positive', 'amount is -5', 'UPDATE m SET amount_cents = -5 WHERE order_id = %d'),
    ('amount_positive', 'amount is 0', 'UPDATE m SET amount_cents = 0 WHERE order_id = %d'),
    ('amount_positive', 'amount is NULL', 'UPDATE m SET amount_cents = NULL WHERE order_id = %d'),
    ('status_known', 'status is Pending', "UPDATE m SET status = 'Pending' WHERE order_id = %d"),
    ('status_known', 'status is NULL', 'UPDATE m SET status = NULL WHERE order_id = %d'),
    ('not_in_future', 'placed one hour after the load', 'UPDATE m SET placed_at = loaded_at + INTERVAL 1 HOUR WHERE order_id = %d'),
    ('store_exists', 'store 99', 'UPDATE m SET store_id = 99 WHERE order_id = %d'),
    ('store_exists', 'store is NULL', 'UPDATE m SET store_id = NULL WHERE order_id = %d'),
    ('customer_present', 'a web order without a customer', "UPDATE m SET customer_id = NULL, channel = 'web' WHERE order_id = %d"),
    ('email_format', 'email is n/a', "UPDATE m SET email = 'n/a' WHERE order_id = %d"),
    ('amount_matches_payment', 'amount is 1 cent off', 'UPDATE m SET amount_cents = amount_cents + 1 WHERE order_id = %d'),
    ('payment_exists', 'the payment is missing', 'DELETE FROM p WHERE order_id = %d'),
]
CHECKS = {name: sql for name, sev, sql in rules()}
CHECKS['amount_positive_weak'] = 'amount_cents < 0'                                   # the first version that somebody wrote
CHECKS['status_known_weak'] = 'status_clean NOT IN ' + OK_STATUS                      # the second one
score = {name: [0, 0] for name in CHECKS}


def mutate(sql):
    con.execute('CREATE OR REPLACE TABLE m AS SELECT * FROM clean')
    con.execute('CREATE OR REPLACE TABLE p AS SELECT * FROM clean_pay')
    if sql:
        con.execute(sql % TARGET)
    con.execute(STAGE % {'t': 'ms', 'raw': 'm', 'pay': 'p'})


mutate(None)
print('mutation baseline: %d rows in the clean table, %d rules, rows failing any rule: %d' % (one('SELECT count(*) FROM ms'), len(CHECKS), sum(one('SELECT count(*) FROM ms WHERE coalesce(%s, false)' % c) for c in CHECKS.values())))
for rule, what, sql in MUTATIONS:
    mutate(sql)
    for name in (rule, rule + '_weak'):
        if name in CHECKS:
            hit = one('SELECT count(*) FROM ms WHERE coalesce(%s, false)' % CHECKS[name]) > 0
            score[name][0] += hit
            score[name][1] += 1
            print('mutation: %s | %s | %s' % (name, what, 'caught' if hit else 'MISSED'))
for name, (hit, n) in score.items():
    print('mutation score: %s | caught %d of %d' % (name, hit, n))
