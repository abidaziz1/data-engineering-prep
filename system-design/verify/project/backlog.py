"""What a consumer does to a queue when it is sized for the average, and when it is sized for the peak.

One day of Brewline events at today's size (the same rules as events.py, 30 times the sessions in one day) arrives second by second.
A consumer that handles a fixed number of events per second reads the queue in the order of arrival. Whatever it cannot handle waits.
The program counts the events that wait and how long the wait gets. Nothing is timed: a second is a step of the model.
"""
import datetime
import tempfile

import duckdb

import events as ev

ev.DAYS, ev.SESSIONS_PER_DAY = 1, 30 * ev.SESSIONS_PER_DAY
con = duckdb.connect()
con.execute("SET threads = 1")
ev.load(con, tempfile.mkdtemp(prefix='sd_backlog_'))
HORIZON = 30 * 3600                                                    # the day plus the six hours in which the last late events arrive
arrivals = [0] * HORIZON
for sec, n in con.execute("SELECT CAST(epoch(received_at) - epoch(TIMESTAMP '%s') AS BIGINT) AS s, count(*) FROM events GROUP BY s" % ev.START).fetchall():
    arrivals[sec] += n
total = sum(arrivals)
print('events: %d in one day at the size of today | %.2f a second on average' % (total, total / 86400))
print('arrivals: busiest second | %d | busiest minute | %d | busiest hour | %d' % (
    max(arrivals), max(sum(arrivals[i:i + 60]) for i in range(0, 86400, 60)), max(sum(arrivals[i:i + 3600]) for i in range(0, 86400, 3600))))


def clock(sec):
    return '%02d:%02d:%02d%s' % (sec // 3600 % 24, sec // 60 % 60, sec % 60, ' the next day' if sec >= 86400 else '')


# the speeds to try: the average, twice and three times the average, the busiest minute, a quarter more than that, and the busiest second
average = -(-total // 86400)
minute_rate = -(-max(sum(arrivals[i:i + 60]) for i in range(0, 86400, 60)) // 60)
curves = []
print('columns: consumer | most events waiting | longest wait in seconds | at | seconds with a wait over 60 s | queue empty for good from')
for capacity in (average, 2 * average, 3 * average, minute_rate, minute_rate + minute_rate // 4, max(arrivals)):
    queue = 0
    worst = (0, 0)                                                     # (seconds needed to clear the queue, second of the day)
    over_a_minute = 0
    last_waiting = 0
    peak_queue = 0
    curve = []                                                         # the queue at the end of every ten minutes
    for sec in range(HORIZON):
        queue = max(0, queue + arrivals[sec] - capacity)               # the consumer handles up to `capacity` events in this second
        wait = -(-queue // capacity)                                   # whole seconds the consumer needs to clear what is left
        if wait > worst[0]:
            worst = (wait, sec)
        over_a_minute += wait > 60
        peak_queue = max(peak_queue, queue)
        if queue:
            last_waiting = sec
        if sec % 600 == 599:
            curve.append(queue)
    curves.append('curve: %d | %s' % (capacity, ' '.join(str(v) for v in curve)))
    print('consumer: %d a second | %d | %d | %s | %d | %s' % (capacity, peak_queue, worst[0], clock(worst[1]) if worst[0] else 'never', over_a_minute,
                                                        clock(last_waiting + 1) if last_waiting else 'always'))
for line in curves:
    print(line)
print('done')
