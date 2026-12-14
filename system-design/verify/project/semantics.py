"""What happens to the rows when a consumer crashes. Every crash point, every design, counted.

The broker is a plain Python list of orders and one committed offset. The sink is a real DuckDB table. A consumer reads an order,
writes it to the sink and commits its offset. A crash can come at three points of the work on one order, and the consumer then
restarts from the last committed offset. The program tries every message and every crash point and counts the rows that end up in the sink.

This is a model of the four designs, not Kafka and not a warehouse. The crash points are the same in every real system.
"""
import duckdb

DESIGNS = ['commit first, then write', 'write first, then commit', 'write first, then commit, keyed sink', 'write and commit in one transaction']
CRASH_POINTS = ['no crash', 'after the read', 'in the middle', 'after both steps']
CLEAN = [(1001, 450), (1002, 525), (1003, 300), (1004, 375), (1005, 600), (1006, 250)]
RETRY = [(1001, 450), (1002, 525), (1003, 300), (1003, 300), (1004, 375), (1005, 600), (1006, 250)]     # the producer sent order 1003 twice
BROKERS = [('clean log', CLEAN), ('log with a producer retry', RETRY)]


class Crash(Exception):
    pass


def run(design, messages, crash):
    """Run one consumer to the end with at most one crash. crash is None or (message index, crash point 1, 2 or 3). Return the sink rows."""
    con = duckdb.connect()
    keyed = design == DESIGNS[2]
    con.execute("CREATE TABLE sink (order_id INTEGER%s, amount INTEGER)" % (' PRIMARY KEY' if keyed else ''))
    con.execute("CREATE TABLE db_offset (next_offset INTEGER)")
    con.execute("INSERT INTO db_offset VALUES (0)")
    broker = {'committed': 0}                                    # the offset the broker remembers for this consumer

    def write(o):
        order_id, amount = messages[o]
        con.execute("INSERT OR REPLACE INTO sink VALUES (?, ?)" if keyed else "INSERT INTO sink VALUES (?, ?)", [order_id, amount])

    def consume(crash):
        start = con.execute("SELECT next_offset FROM db_offset").fetchone()[0] if design == DESIGNS[3] else broker['committed']
        for o in range(start, len(messages)):
            if crash == (o, 1):
                raise Crash()
            if design == DESIGNS[0]:
                broker['committed'] = o + 1                      # step 1: commit
                if crash == (o, 2):
                    raise Crash()
                write(o)                                         # step 2: write
            elif design == DESIGNS[3]:
                con.execute("BEGIN")
                write(o)                                         # step 1: write, inside the transaction
                con.execute("UPDATE db_offset SET next_offset = ?", [o + 1])
                if crash == (o, 2):
                    con.execute("ROLLBACK")                      # the database drops the open transaction when the consumer dies
                    raise Crash()
                con.execute("COMMIT")                            # step 2: commit the row and the offset together
            else:
                write(o)                                         # step 1: write
                if crash == (o, 2):
                    raise Crash()
                broker['committed'] = o + 1                      # step 2: commit
            if crash == (o, 3):
                raise Crash()

    try:
        consume(crash)
    except Crash:
        consume(None)                                            # the restart: nothing crashes now
    return con.execute("SELECT order_id, amount FROM sink ORDER BY order_id, amount").fetchall()


def judge(messages, rows):
    """Count the orders that the log holds but the sink lacks, and the extra copies in the sink."""
    want = {m[0] for m in messages}
    have = {}
    for order_id, _ in rows:
        have[order_id] = have.get(order_id, 0) + 1
    return len(want - set(have)), sum(n - 1 for n in have.values() if n > 1)


if __name__ == '__main__':
    for design in DESIGNS:
        for broker_name, messages in BROKERS:
            for point, name in enumerate(CRASH_POINTS):
                schedules = [None] if point == 0 else [(i, point) for i in range(len(messages))]
                lost = dup = ok = 0
                for crash in schedules:
                    missing, extra = judge(messages, run(design, messages, crash))
                    lost += missing > 0
                    dup += extra > 0
                    ok += missing == 0 and extra == 0
                print('semantics: %s | %s | %s | %d | %d | %d | %d' % (design, broker_name, name, len(schedules), lost, dup, ok))
    print('done')
