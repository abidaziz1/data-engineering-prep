"""Counting events per five minute window when some events arrive late.

The truth is a DuckDB query over the event time. Each strategy below sees the events in the order they arrived and has to
reproduce that truth with a counter that moves forward in time:

  processing time      a window holds what arrived during those five minutes, whatever time was on the phone
  event time + bound   a window holds what happened in those five minutes. A watermark (the newest event time seen so far minus a
                       bound) decides when a window is closed. An event for a closed window is dropped.
  ... + allowed        a closed window still takes late events for a while and sends a corrected result each time

Nothing is timed. The same rules, in the same words, are used by the windowing lab and by the coding round of the course.
"""
import datetime
import statistics
import tempfile

import duckdb

import events as ev

EPOCH = datetime.datetime(1970, 1, 1)
SIZE = 300                                                           # five minutes


def seconds(t):
    """Whole seconds since 1970 for a naive timestamp."""
    return int((t - EPOCH).total_seconds() // 1)


def run_windows(stream, size, bound, allowed):
    """stream: list of (event time, arrival time) in whole seconds, in arrival order.
    Return (counts per window start, events dropped, corrections sent, arrival time of the first result per window start).

    The watermark before an event is the newest event time of the earlier events minus the bound. A window ends at start + size.
    The window sends its first result when the watermark reaches its end. An event is dropped when the watermark has passed the end of
    its window by more than allowed. An event that is not dropped but comes after the first result is a correction."""
    counts, first, dropped, corrections = {}, {}, 0, 0
    newest = None
    nxt = None                                                        # the next window that has not sent a first result
    for t, arrived in stream:
        wm = None if newest is None else newest - bound
        start = t - t % size
        if wm is not None and start + size + allowed <= wm:
            dropped += 1
        else:
            counts[start] = counts.get(start, 0) + 1
            if wm is not None and start + size <= wm:
                corrections += 1
        if newest is None or t > newest:
            newest = t
            if nxt is None:
                nxt = newest - newest % size
            wm = newest - bound
            while nxt + size <= wm:                                   # every window that the watermark has just passed sends its result
                first.setdefault(nxt, arrived)
                nxt += size
    return counts, dropped, corrections, first


def sql_counts(con, size, bound, allowed):
    """The same counts from one SQL query with a running maximum. A second way to say the rules, used to cross-check run_windows."""
    rows = con.execute("""
        WITH s AS (SELECT t, t - t %% %d AS start,
                          max(t) OVER (ORDER BY idx ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING) - %d AS wm FROM stream)
        SELECT start, count(*) FILTER (WHERE wm IS NULL OR start + %d + %d > wm) AS n FROM s GROUP BY start
        HAVING count(*) FILTER (WHERE wm IS NULL OR start + %d + %d > wm) > 0""" % (size, bound, size, allowed, size, allowed)).fetchall()
    return dict(rows)


if __name__ == '__main__':
    events = ev.make_events()
    stream = [(seconds(e['ts']), seconds(e['received_at'])) for e in events]
    con = duckdb.connect()
    con.execute("SET threads = 1")
    con.execute("CREATE TABLE stream (idx BIGINT, t BIGINT, arrived BIGINT)")
    path = tempfile.mkdtemp(prefix='sd_windows_') + '/stream.csv'
    with open(path, 'w') as f:
        f.writelines('%d,%d,%d\n' % (i, t, a) for i, (t, a) in enumerate(stream))
    con.execute("COPY stream FROM '%s' (FORMAT CSV)" % path)

    truth = dict(con.execute("SELECT t - t %% %d AS start, count(*) FROM stream GROUP BY start" % SIZE).fetchall())
    n = len(stream)
    print('truth: %d windows of %d seconds | %d events' % (len(truth), SIZE, n))

    def wrong(counts):
        return sum(1 for s in set(truth) | set(counts) if truth.get(s, 0) != counts.get(s, 0))

    # processing time: the window is the one in which the event arrived
    pt = {}
    moved = 0
    for t, a in stream:
        pt[a - a % SIZE] = pt.get(a - a % SIZE, 0) + 1
        moved += (a - a % SIZE) != (t - t % SIZE)
    print('processing: events counted in another window | %d | %.2f | windows with a wrong count | %d | %.1f' %
          (moved, 100 * moved / n, wrong(pt), 100 * wrong(pt) / len(truth)))
    print('columns: strategy | dropped | share of events | corrections | wrong windows | share of windows | median wait | 95th wait | longest wait')

    for bound, allowed in ((0, 0), (10, 0), (60, 0), (300, 0), (3600, 0), (21600, 0), (10, 3600), (10, 21600), (60, 3600)):
        counts, dropped, corrections, first = run_windows(stream, SIZE, bound, allowed)
        delays = sorted(first[s] - (s + SIZE) for s in first if s in counts)
        print('strategy: bound %d s, allowed %d s | %d | %.2f | %d | %d | %.1f | %d | %d | %d' %
              (bound, allowed, dropped, 100 * dropped / n, corrections, wrong(counts), 100 * wrong(counts) / len(truth),
               statistics.median(delays), delays[int(0.95 * (len(delays) - 1))], delays[-1]))

    # the second way to say the rules gives the same counts
    for bound, allowed in ((0, 0), (10, 0), (60, 3600), (3600, 0)):
        mine = run_windows(stream, SIZE, bound, allowed)[0]
        theirs = sql_counts(con, SIZE, bound, allowed)
        diff = sum(1 for s in set(mine) | set(theirs) if mine.get(s, 0) != theirs.get(s, 0))
        print('check: bound %d s, allowed %d s | %d | %d' % (bound, allowed, len(set(mine) | set(theirs)), diff))
    print('done')
