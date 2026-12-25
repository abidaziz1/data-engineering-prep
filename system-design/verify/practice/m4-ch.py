# ---- says
The tests kill your process before each call to `db.execute` or `broker.commit`, then start it again. The database drops the open transaction, and your code is loaded again.
# ---- headings
With no crash
With a crash before each call, and a restart
Right when nothing goes wrong, wrong when the process is killed.
# ---- tests
import sqlite3

CLEAN = [(1001, 450), (1002, 525), (1003, 300), (1004, 375), (1005, 600), (1006, 250)]
RETRY = CLEAN[:3] + [(1003, 300)] + CLEAN[3:]
ONCE = 'every run ends with orders 1001 to 1006, once each'
LIMIT = 200


class Crash(BaseException):
    """The process dies. It is not an Exception, so `except Exception` cannot catch it, as no code catches a real crash."""


class World:
    """One start of the consumer. It numbers each call and kills the consumer before call number crash_at. A dead process makes no more calls."""

    def __init__(self, crash_at):
        self.crash_at, self.names, self.dead = crash_at, [], False

    def call(self, name):
        if self.dead:
            raise Crash()
        self.names.append(name)
        if len(self.names) == self.crash_at:
            self.dead = True
            raise Crash()
        if len(self.names) > LIMIT:
            raise RuntimeError('more than %d calls in one start, so the consumer does not end' % LIMIT)


class Log:
    def __init__(self, rows):
        self.rows, self.reads = list(rows), 0

    def __len__(self):
        return len(self.rows)

    def __getitem__(self, i):
        value = self.rows[i]
        self.reads += len(value) if isinstance(i, slice) else 1
        return value

    def __iter__(self):
        for value in self.rows:
            self.reads += 1
            yield value


class Db:
    def __init__(self, conn, world):
        self._conn, self._world = conn, world

    def execute(self, sql, params=()):
        text = ' '.join(str(sql).split())
        self._world.call('db.execute("%s")' % (text if len(text) <= 50 else text[:47] + '...'))
        return self._conn.execute(sql, params)


class Broker:
    def __init__(self):
        self._committed, self.world = 0, None

    @property
    def committed(self):
        return self._committed

    def commit(self, next_offset):
        self.world.call('broker.commit(%s)' % (next_offset,))
        self._committed = next_offset


def database():
    conn = sqlite3.connect(':memory:', isolation_level=None)
    conn.execute('CREATE TABLE sink (order_id INTEGER, amount INTEGER)')
    conn.execute('CREATE TABLE progress (next_offset INTEGER)')
    conn.execute('INSERT INTO progress VALUES (0)')
    return conn


def start(log, conn, broker, world):
    """One start of the process: your code is loaded again, as after a restart."""
    fresh()
    broker.world = world
    you.consume(log, Db(conn, world), broker)


def table(conn):
    return [tuple(r) for r in conn.execute('SELECT order_id, amount FROM sink ORDER BY order_id, amount')]


def once(rows):
    """One start with no crash."""
    conn, broker, log, world = database(), Broker(), Log(rows), World(None)
    start(log, conn, broker, world)
    return conn, broker, log, world


def judge(rows):
    have = {}
    for r in rows:
        have[r[0]] = have.get(r[0], 0) + 1
    missing = [i for i, _ in CLEAN if i not in have]
    repeated = sorted(i for i in have if have[i] > 1)
    strange = [r for r in rows if r not in CLEAN]
    if missing:
        return 'order %d is missing from the table' % missing[0]
    if repeated:
        return 'order %d is in the table %d times' % (repeated[0], have[repeated[0]])
    if strange:
        return 'the table holds %r, which is not an order of the log' % (strange[0],)
    return ''


def crashes(rows):
    """Runs the consumer once for each call that it makes, with a crash before that call. Gives ONCE, or a sentence about the first wrong run."""
    calls = len(once(rows)[3].names)
    for k in range(1, calls + 1):
        conn, broker, log, first = database(), Broker(), Log(rows), World(k)
        try:
            start(log, conn, broker, first)
        except Crash:
            pass
        where = 'a crash before call %d, %s: ' % (k, first.names[-1] if first.names else 'which it never made')
        if conn.in_transaction:
            conn.execute('ROLLBACK')
        try:
            start(log, conn, broker, World(None))
        except Exception as e:
            return where + 'after the restart it stopped with %s: %s' % (type(e).__name__, str(e)[:100])
        problem = judge(table(conn))
        if problem:
            return where + problem
    return ONCE


def idle(rows):
    conn, broker, log, _ = once(rows)
    before = table(conn)
    log.reads = 0
    start(log, conn, broker, World(None))
    return {'messages read': log.reads, 'table changed': table(conn) != before}


case('the clean log', 'consume(log, db, broker)', lambda: table(once(CLEAN)[0]), CLEAN, page=True,
     why='The table has to hold each of the six orders once.', data={'log': CLEAN})
case('the log with a producer retry', 'consume(log, db, broker)', lambda: table(once(RETRY)[0]), CLEAN, page=True,
     why='The producer sent order 1003 twice. Both messages are real, and the table still holds it once.', data={'log': RETRY})
case('the clean log, killed before every call', 'consume(log, db, broker), killed before call 1, then 2, and so on, and started again', lambda: crashes(CLEAN), ONCE,
     why='Write first, then commit. A commit before the write loses the order when the process dies in between.', data={'log': CLEAN})
case('the retry log, killed before every call', 'consume(log, db, broker), killed before call 1, then 2, and so on, and started again', lambda: crashes(RETRY), ONCE,
     why='A crash between the write and the commit makes the consumer write the same order again. The second write must not add a row.', data={'log': RETRY})
case('started again after it finished', 'consume(log, db, broker), then once more', lambda: idle(CLEAN), {'messages read': 0, 'table changed': False},
     why='Commit the next offset to read. A consumer that has finished has nothing left to read.', data={'log': CLEAN})
# ---- right: Say that one order id is one row, write by key, then commit the next offset
# ---- wrong: Commit the offset first, then write
def consume(log, db, broker):
    db.execute("CREATE UNIQUE INDEX IF NOT EXISTS by_id ON sink (order_id)")
    for offset in range(broker.committed, len(log)):
        row = log[offset]
        broker.commit(offset + 1)
        db.execute("INSERT OR REPLACE INTO sink VALUES (?, ?)", row)
# ---- wrong: Write with a plain insert, then commit
def consume(log, db, broker):
    for offset in range(broker.committed, len(log)):
        row = log[offset]
        db.execute("INSERT INTO sink VALUES (?, ?)", row)
        broker.commit(offset + 1)
# ---- mutant: starts one message late
range(broker.committed, len(log))
# =>
range(broker.committed + 1, len(log))
# ---- mutant: commits the offset it has read, not the next one
broker.commit(offset + 1)
# =>
broker.commit(offset)
