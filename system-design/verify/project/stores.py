"""An alert for one store. A store sells a few orders an hour, so a count of zero is a normal hour, and a rule has to know that.

The program counts the orders that arrived in each hour for each of the 12 stores over the 30 days (8,640 store-hours). The usual level of an hour of the day is the
mean over the 360 store-days of the sample. (A median of a count that is 0 or 1 is 0, so it would say nothing.) Three rules are tried on the normal data, and then on one day (2026-03-15)
where the program puts in a failure of its own making: the orders of store 3 stop for some hours. No alert is sent. Nothing is timed.
A rule is asked at the end of every hour, and it may look at the last hour and at the last three hours.
"""
import tempfile

import duckdb

import events as ev

STORES, DAYS, DAY, STORE = ev.STORES, ev.DAYS, 14, 3          # day 14 is 2026-03-15. Store 3 is the store where the failures are put in.
HOURS = DAYS * 24

con = duckdb.connect()
con.execute("SET threads = 1")
ev.load(con, tempfile.mkdtemp(prefix='sd_stores_'))

orders = [[0] * HOURS for _ in range(STORES + 1)]               # orders[store][hour of the sample], stores are 1 to 12
inside = 0
rows = con.execute("""SELECT store_id, date_diff('day', DATE '2026-03-01', CAST(received_at AS DATE)) AS d, hour(received_at) AS h, count(*) AS n
                      FROM events WHERE event_type = 'order_placed' GROUP BY ALL""").fetchall()
total = sum(n for _, _, _, n in rows)
for s, d, h, n in rows:
    if 0 <= d < DAYS:
        orders[s][d * 24 + h] = n
        inside += n
cells = STORES * HOURS
empty = sum(1 for s in range(1, STORES + 1) for g in range(HOURS) if orders[s][g] == 0)
print('stores: %d stores | %d days | %d store-hours | %d orders arrived in those hours | %d arrived after the last day and are left out' % (STORES, DAYS, cells, inside, total - inside))
print('empty: %d of %d store-hours have no order | %.1f' % (empty, cells, 100.0 * empty / cells))
for s in range(1, STORES + 1):
    k = sum(orders[s])
    print('store: %d | %d | %.1f' % (s, k, 100.0 * k / inside))

usual, zero = [], []
for h in range(24):
    vals = [orders[s][d * 24 + h] for s in range(1, STORES + 1) for d in range(DAYS)]
    usual.append(sum(vals) / float(len(vals)))
    zero.append(sum(1 for v in vals if v == 0))
    print('hour: %02d:00 | %.2f | %d | %d' % (h, usual[h], zero[h], len(vals)))


def window(series, g, k):
    """The orders of the last k hours up to and including hour g, and the usual level of the same hours. A window at the start of the sample is shorter."""
    lo = max(0, g - k + 1)
    return sum(series[lo:g + 1]), sum(usual[x % 24] for x in range(lo, g + 1))


RULES = [('no order in the last hour', lambda n1, u1, n3, u3: n1 == 0),
         ('no order in the last 3 hours', lambda n1, u1, n3, u3: n3 == 0),
         ('no order where the usual is 5 or more',
          lambda n1, u1, n3, u3: (n1 == 0 and u1 >= 5) or (n3 == 0 and u3 >= 5))]    # the last hour, or the last 3 hours, whose usual level is 5 orders or more


def alerts(series_of, rule, lo=0, hi=HOURS):
    """The (store, hour) pairs where the rule fires, between hour lo and hour hi of the sample, for the series that series_of(store) gives."""
    out = []
    for s in range(1, STORES + 1):
        series = series_of(s)
        for g in range(lo, hi):
            n1, u1 = window(series, g, 1)
            n3, u3 = window(series, g, 3)
            if rule(n1, u1, n3, u3):
                out.append((s, g))
    return out


for name, rule in RULES:
    month = alerts(lambda s: orders[s], rule)
    day = [a for a in month if DAY * 24 <= a[1] < (DAY + 1) * 24]
    print('rule: %s | %d of %d normal store-hours | %d of %d store-hours on the normal day' % (name, len(month), cells, len(day), STORES * 24))

FAILURES = [('store %d sends no orders from 07:00 to 09:00' % STORE, range(7, 9)),
            ('store %d sends no orders from 11:00 to 14:00' % STORE, range(11, 14)),
            ('store %d sends no orders from 21:00 to 24:00' % STORE, range(21, 24))]
for fname, hours in FAILURES:
    cut = list(orders[STORE])
    for h in hours:
        cut[DAY * 24 + h] = 0
    for name, rule in RULES:
        fired = alerts(lambda s: cut if s == STORE else orders[s], rule, DAY * 24, (DAY + 1) * 24)
        failing = set((STORE, DAY * 24 + h) for h in hours)
        caught = sorted(g for (s, g) in fired if (s, g) in failing)
        wait = (caught[0] - DAY * 24 - hours[0] + 1) if caught else 0       # hours of silence before the first alert, counted from the start of the failure
        print('failure: %s | %s | %d | %d | %d | %d' % (fname, name, len(failing), len(caught), wait, len(fired) - len(caught)))
