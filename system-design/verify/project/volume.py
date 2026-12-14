"""A volume check for the events that arrive every hour. A rule with a fixed floor fires every night, and a rule that knows the usual level of the hour does not.

The program counts the events that arrived in each hour of each of the 30 days of the sample (720 hours), takes the median of the 30 days as the usual level of each hour of
the day, and tries four rules: on the 30 normal days, and on one day (2026-03-15) where the program puts in a failure of its own making. No alert is sent. Nothing is timed.
A failure here is made up: the counts of some hours of that day are cut, and the rules are asked which hours they would alert.
"""
import datetime
import tempfile

import duckdb

import events as ev

con = duckdb.connect()
con.execute("SET threads = 1")
work = tempfile.mkdtemp(prefix='sd_volume_')
ev.load(con, work)

DAYS, DAY = ev.DAYS, 14                                  # day 14 is 2026-03-15, the day of the backfill lessons
con.execute("""CREATE TABLE per_hour AS
    SELECT g.d AS d, g.h AS h, count(e.event_id) AS n
    FROM (SELECT a.range AS d, b.range AS h FROM range(%d) a, range(24) b) g
    LEFT JOIN (SELECT event_id, date_diff('day', DATE '2026-03-01', CAST(received_at AS DATE)) AS d, hour(received_at) AS h FROM events) e ON e.d = g.d AND e.h = g.h
    GROUP BY g.d, g.h""" % DAYS)
matrix = [[0] * 24 for _ in range(DAYS)]
for d, h, n in con.execute("SELECT d, h, n FROM per_hour ORDER BY d, h").fetchall():
    matrix[d][h] = n
total = con.execute("SELECT count(*) FROM events").fetchone()[0]
inside = sum(map(sum, matrix))
print('volume: %d days of 24 hours | %d events arrived in those hours | %d arrived after the last day and are left out' % (DAYS, inside, total - inside))

usual = {}
for h, med, lo, hi in con.execute("SELECT h, median(n), min(n), max(n) FROM per_hour GROUP BY h ORDER BY h").fetchall():
    usual[h] = float(med)
    print('usual: %02d:00 | %.1f | %d | %d' % (h, med, lo, hi))
for d in range(DAYS):
    print('matrix: %s | %s' % ((ev.START + datetime.timedelta(days=d)).date(), ' '.join(str(n) for n in matrix[d])))

RULES = [('below 100 an hour', lambda h, n: n < 100),
         ('below 1,000 an hour', lambda h, n: n < 1000),
         ('below half of the usual for the hour', lambda h, n: n * 2 < usual[h]),
         ('below 30% of the usual for the hour', lambda h, n: n * 10 < usual[h] * 3)]
for name, rule in RULES:
    month = sum(1 for d in range(DAYS) for h in range(24) if rule(h, matrix[d][h]))
    day = sum(1 for h in range(24) if rule(h, matrix[DAY][h]))
    print('rule: %s | %d of %d normal hours | %d of 24 hours on the normal day' % (name, month, DAYS * 24, day))

FAILURES = [('60% of the events lost from 07:00 to 09:00', range(7, 9), lambda n: n * 2 // 5),
            ('nothing arrives from 02:00 to 05:00', range(2, 5), lambda n: 0),
            ('nothing arrives from 12:00 to 15:00', range(12, 15), lambda n: 0)]
for fname, hours, cut in FAILURES:
    seen = [cut(n) if h in hours else n for h, n in enumerate(matrix[DAY])]
    for name, rule in RULES:
        fired = [h for h in range(24) if rule(h, seen[h])]
        caught = [h for h in fired if h in hours]
        print('failure: %s | %s | %d | %d | %d' % (fname, name, len(hours), len(caught), len(fired) - len(caught)))
