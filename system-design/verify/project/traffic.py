"""How busy the Brewline app is. One average number hides the peak, and a design has to survive the peak.

The program counts the events that arrive in each second, minute and hour, and prints the average and the busiest one.
It does this twice: for the 30 day sample, and for one day made with the same rules at 30 times the traffic (the size of Brewline today).
It also counts how many events arrive late, how many arrive out of order, and how many of the events are orders. Nothing is timed.
"""
import tempfile

import duckdb

import events as ev

con = duckdb.connect()
con.execute("SET threads = 1")
work = tempfile.mkdtemp(prefix='sd_traffic_')
ev.load(con, work)


def peaks(table, days, tag):
    total = con.execute("SELECT count(*) FROM %s" % table).fetchone()[0]
    seconds = days * 86400
    print('%s events: %d rows over %d days' % (tag, total, days))
    print('%s average: per day | %.0f' % (tag, total / days))
    print('%s average: per hour | %.1f' % (tag, total / days / 24))
    print('%s average: per minute | %.2f' % (tag, total / days / 1440))
    print('%s average: per second | %.4f' % (tag, total / seconds))
    for label, bucket, secs in (('second', "date_trunc('second', received_at)", 1), ('minute', "date_trunc('minute', received_at)", 60),
                                ('five minutes', "time_bucket(INTERVAL 5 MINUTE, received_at)", 300), ('hour', "date_trunc('hour', received_at)", 3600)):
        start, n = con.execute("SELECT %s AS b, count(*) AS n FROM %s GROUP BY b ORDER BY n DESC, b LIMIT 1" % (bucket, table)).fetchone()
        print('%s busiest: %s | %s | %d | %.1f | %.1f' % (tag, label, start, n, n / secs, n / (total / seconds * secs)))
    return total


total = peaks('events', 30, 'sample')

# the busiest hour of the day over the month (the daily rhythm)
rows = con.execute("SELECT hour(received_at) AS h, count(*) AS n FROM events GROUP BY h ORDER BY h").fetchall()
peak_h, peak_n = max(rows, key=lambda r: (r[1], -r[0]))
quiet_h, quiet_n = min(rows, key=lambda r: (r[1], r[0]))
print('rhythm: busiest hour of the day | %02d:00 | %.1f%% of the day | %.1f times an average hour' % (peak_h, 100 * peak_n / total, peak_n / (total / 24)))
print('rhythm: quietest hour of the day | %02d:00 | %.1f%% of the day | %.2f times an average hour' % (quiet_h, 100 * quiet_n / total, quiet_n / (total / 24)))
for h, n in rows:                                    # the whole rhythm: what a normal hour of the day looks like
    print('hour: %02d:00 | %d | %.2f' % (h, n, 100 * n / total))

# late and out of order
for label, secs in (('more than 5 seconds', 5), ('more than 1 minute', 60), ('more than 1 hour', 3600)):
    n = con.execute("SELECT count(*) FROM events WHERE epoch(received_at) - epoch(ts) > %d" % secs).fetchone()[0]
    print('late: %s after it happened | %d | %.2f' % (label, n, 100 * n / total))
# an event is out of order when an event with a later event time arrived before it
n_ooo = con.execute("""SELECT count(*) FROM (SELECT ts, max(ts) OVER (ORDER BY received_at, event_id ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING) AS seen
                       FROM events) WHERE ts < seen""").fetchone()[0]
print('order: events that arrive after a newer event | %d | %.2f' % (n_ooo, 100 * n_ooo / total))

# one day at the size of Brewline today: 30 times the sessions, the same rules
ev.DAYS, ev.SESSIONS_PER_DAY = 1, 30 * ev.SESSIONS_PER_DAY
ev.load(con, work, 'events_today')
total_today = peaks('events_today', 1, 'today')

# the orders: the same sessions as the sample, so the same number of orders. In the sample they take 30 days, today they take one
for tag, table, n_total in (('sample', 'events', total), ('today', 'events_today', total_today)):
    n_orders = con.execute("SELECT count(*) FROM %s WHERE event_type = 'order_placed'" % table).fetchone()[0]
    print('%s orders: order_placed events | %d | %.2f' % (tag, n_orders, 100 * n_orders / n_total))
print('done')
