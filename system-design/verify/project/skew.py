"""How evenly a key spreads the Brewline events over partitions. Nothing is timed.

A partition key decides which partition an event goes to, and one partition is one worker. If one key holds a big share of the events,
that worker gets a big share of the work, and the other workers wait. The program hashes each key into partitions and counts.
The skew comes from the made-up users of events.py: a few users open the app far more often than the rest.
"""
import tempfile

import duckdb

import events as ev

con = duckdb.connect()
con.execute("SET threads = 1")
ev.load(con, tempfile.mkdtemp(prefix='sd_skew_'))
total = con.execute("SELECT count(*) FROM events").fetchone()[0]
print('events: %d rows' % total)

# how much of the traffic the heaviest users produce
users = con.execute("SELECT count(*) AS n FROM events GROUP BY user_id ORDER BY n DESC").fetchall()
n_users = len(users)
print('users: %d users, the heaviest user sent %d events (%.2f%% of all)' % (n_users, users[0][0], 100 * users[0][0] / total))
for pct in (1, 10):
    k = max(1, n_users * pct // 100)
    print('users: the heaviest %d%% of users (%d users) sent %.1f%% of all events' % (pct, k, 100 * sum(u[0] for u in users[:k]) / total))


def spread(label, bucket_sql, partitions, where=''):
    """Count the events in each partition. The ratio is the biggest partition against the average partition."""
    rows = con.execute("SELECT count(*) FROM events %s" % where).fetchone()[0]
    counts = [r[0] for r in con.execute("SELECT count(*) FROM (SELECT %s AS b FROM events %s) GROUP BY b" % (bucket_sql, where)).fetchall()]
    counts += [0] * (partitions - len(counts))                    # a partition that no key reached
    mean = rows / partitions
    print('skew: %s | %d | %.1f | %.1f | %.1f' % (label, partitions, 100 * max(counts) / rows, 100 * mean / rows, max(counts) / mean))


spread('event_id, hashed', "hash(event_id) % 64", 64)
spread('session_id, hashed', "hash(session_id) % 64", 64)
spread('user_id, hashed', "hash(user_id) % 64", 64)
spread('user_id, hashed', "hash(user_id) % 512", 512)
spread('user_id plus a salt of 8, hashed', "hash(user_id, hash(event_id) % 8) % 64", 64)
spread('country, one partition each', "country", con.execute("SELECT count(DISTINCT country) FROM events").fetchone()[0])
spread('event_type, one partition each', "event_type", con.execute("SELECT count(DISTINCT event_type) FROM events").fetchone()[0])
spread('hour of the day, one partition each', "hour(ts)", 24)
# the orders only: twelve stores cannot fill sixty four partitions
spread('store_id of the orders, one partition each', "store_id", con.execute("SELECT count(DISTINCT store_id) FROM events WHERE event_type = 'order_placed'").fetchone()[0], "WHERE event_type = 'order_placed'")
spread('store_id of the orders, hashed', "hash(store_id) % 64", 64, "WHERE event_type = 'order_placed'")
print('done')
