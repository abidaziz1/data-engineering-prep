"""Runs consume(log, db, broker) of one consumer in a process of its own, and crashes it before every call that it makes.

usage: runner.py <my_consumer.py> <logs as JSON>
A consumer talks to the world with two kinds of calls: db.execute(sql, params) and broker.commit(next_offset). The runner counts them. It runs the consumer once without a crash, and then once
for each call that the first run made, with the process killed just before that call. A crash is an exception that is not an Exception, so a consumer cannot catch it by accident, and a
dead process makes no more calls. The database drops the transaction that was open at the crash, and the supervisor starts the consumer again with the same three arguments. The
function is loaded again for each start, so nothing that the consumer keeps in memory survives a crash. Only the database and the broker do.
After a run without a crash, the runner starts the consumer once more and counts the messages that it reads, and whether the table changed.
Prints one line that starts with @@ROUND and holds JSON: for every log, every run, with the table at the end and what happened. It does not judge anything: roundlib.py does that.
"""
import contextlib
import io
import json
import sqlite3
import sys
import traceback

sys.dont_write_bytecode = True
source_path, logs = sys.argv[1], json.loads(sys.argv[2])

# One start of the consumer may make this many calls. A consumer that makes more is stopped, because it does not end.
LIMIT = 200


class Crash(BaseException):
    """The process dies. It is a BaseException, so that `except Exception` in a consumer cannot catch it, as no code can catch a real crash."""


class Stop(BaseException):
    """The consumer made more than LIMIT calls in one start."""


class World:
    """One start of the consumer. It numbers every call, and it kills the consumer before the call that the schedule names. A dead process makes no more calls,
    and `fate` says how the process ended: 'crash' for the crash of the schedule, 'stop' for a consumer that made too many calls, and None for neither."""

    def __init__(self, crash_at):
        self.crash_at, self.names, self.fate = crash_at, [], None

    def call(self, name):
        if self.fate == 'crash':
            raise Crash()
        if self.fate == 'stop':
            raise Stop()
        self.names.append(name)
        if len(self.names) == self.crash_at:
            self.fate = 'crash'
            raise Crash()
        if len(self.names) > LIMIT:
            self.fate = 'stop'
            raise Stop()


class Log:
    """The messages. log[offset] is (order_id, amount), len(log) is the number of messages. The reads are counted, because a finished consumer must not read again."""

    def __init__(self, rows):
        self._rows, self._reads = tuple(tuple(r) for r in rows), 0

    def __len__(self):
        return len(self._rows)

    def __getitem__(self, i):
        value = self._rows[i]
        self._reads += len(value) if isinstance(i, slice) else 1
        return value

    def __iter__(self):
        for value in self._rows:
            self._reads += 1
            yield value


def shorten(sql):
    """The statement on one line, cut at 60 characters, for the messages."""
    text = ' '.join(str(sql).split())
    return text if len(text) <= 60 else text[:57] + '...'


class Db:
    """The database. It has one method, execute, and every call is a place where the process can die."""

    def __init__(self, conn, world):
        self._conn, self._world = conn, world

    def execute(self, sql, params=()):
        self._world.call('db.execute("%s")' % shorten(sql))
        return self._conn.execute(sql, params)


class Broker:
    """What the broker remembers for this consumer: one offset. It lives through crashes."""

    def __init__(self):
        self._committed, self.world = 0, None

    @property
    def committed(self):
        return self._committed

    def commit(self, next_offset):
        self.world.call('broker.commit(%s)' % (next_offset,))
        self._committed = next_offset


def last_line():
    return traceback.format_exc().strip().split('\n')[-1]


def describe(e):
    """The last line of the error. For an exception that is not the one being handled, the traceback of the exception itself."""
    if isinstance(e, Stop):
        return 'it made more than %d calls in one start, so it does not end' % LIMIT
    return ''.join(traceback.format_exception_only(type(e), e)).strip().split('\n')[-1]


def table_rows(conn):
    return [list(r) for r in conn.execute('SELECT order_id, amount FROM sink ORDER BY order_id, amount').fetchall()]


def rollback(conn):
    """A process that dies leaves its open transaction, and the database drops it."""
    if conn.in_transaction:
        conn.execute('ROLLBACK')


def fresh():
    """A new database, as the checker makes it: a table with no key, and the table that holds one offset."""
    conn = sqlite3.connect(':memory:', isolation_level=None)
    conn.execute('CREATE TABLE sink (order_id INTEGER, amount INTEGER)')
    conn.execute('CREATE TABLE progress (next_offset INTEGER)')
    conn.execute('INSERT INTO progress VALUES (0)')
    return conn


def start(code, log, conn, broker, world):
    """One start of the process: the file is loaded again, and consume runs with a new Db and the same log and broker."""
    namespace = {'__name__': 'consumer'}
    exec(code, namespace)
    broker.world = world
    namespace['consume'](log, Db(conn, world), broker)


def scenario(code, rows, crash_at):
    """One run: the consumer, the crash that the schedule names (None for no crash), the restart, and for a run without a crash one more start."""
    conn, broker, log = fresh(), Broker(), Log(rows)
    run = {'crash_at': crash_at, 'calls': 0, 'crash_call': None, 'error': None, 'when': None, 'rows': None, 'idle': None}
    first = World(crash_at)
    raised = None
    try:
        start(code, log, conn, broker, first)
    except BaseException as e:      # noqa: BLE001
        raised = e
    run['calls'] = len(first.names)
    if first.fate == 'crash':
        # The process is dead, whatever the consumer did with the exception: a consumer that caught it still made no more calls.
        run['crash_call'] = first.names[-1]
        rollback(conn)
        try:
            start(code, log, conn, broker, World(None))
        except BaseException as e:      # noqa: BLE001
            run['error'], run['when'] = describe(e), 'after the restart'
            rollback(conn)
    elif first.fate == 'stop':
        run['error'], run['when'] = describe(Stop()), 'in the first start'
        rollback(conn)
    elif raised is not None:
        run['error'], run['when'] = describe(raised), 'in the first start'
        rollback(conn)
    try:
        run['rows'] = table_rows(conn)
    except BaseException:      # noqa: BLE001
        run['error'] = run['error'] or 'the table sink cannot be read: ' + last_line()
        run['when'] = run['when'] or 'at the end'
    if crash_at is None and run['error'] is None:
        log._reads = 0
        idle = {'reads': 0, 'error': None, 'changed': False}
        try:
            start(code, log, conn, broker, World(None))
        except BaseException as e:      # noqa: BLE001
            idle['error'] = describe(e)
            rollback(conn)
        idle['reads'] = log._reads
        try:
            idle['changed'] = table_rows(conn) != run['rows']
        except BaseException:      # noqa: BLE001
            idle['error'] = idle['error'] or 'the table sink cannot be read: ' + last_line()
        run['idle'] = idle
    return run


out = io.StringIO()
result = {'error': None, 'logs': []}
try:
    with contextlib.redirect_stdout(out):
        source = open(source_path, encoding='utf-8').read()
        code = compile(source, 'my_consumer.py', 'exec')
        probe = {'__name__': 'consumer'}
        exec(code, probe)
        if not callable(probe.get('consume')):
            raise NameError('the file has no function consume(log, db, broker)')
        for lg in logs:
            runs = [scenario(code, lg['rows'], None)]
            runs += [scenario(code, lg['rows'], k) for k in range(1, runs[0]['calls'] + 1)]
            result['logs'].append({'id': lg['id'], 'runs': runs})
except BaseException:      # noqa: BLE001
    result['error'] = last_line()
sys.stdout.write('@@ROUND ' + json.dumps(result, default=repr) + '\n')
