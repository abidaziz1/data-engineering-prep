"""A job that writes one partition of events as Parquet, and what happens when it runs twice or runs too early.

The job copies the events of one event day, or one event hour, into a folder partition.
Part 1 counts the events that an early run misses, for a day job and for an hour job. Part 2 runs the day job twice in three ways: a plain write, an append and an overwrite.
Part 3 repairs an early hour run by writing the hour again. Part 4 does the same repeat with a table that has a primary key. Nothing is timed.
"""
import os
import tempfile

import duckdb

import events as ev

con = duckdb.connect()
con.execute("SET threads = 1")
work = tempfile.mkdtemp(prefix='sd_backfill_')
ev.load(con, work)
UNITS = {'day': ("CAST(ts AS DATE) = DATE '2026-03-15'", 'day'),
         'hour': ("ts >= TIMESTAMP '2026-03-15 08:00:00' AND ts < TIMESTAMP '2026-03-15 09:00:00'", 'day, hour')}


def source(unit, arrived_before=None):
    """The events of one event day or hour that have arrived by a moment."""
    where = UNITS[unit][0] + (" AND received_at < TIMESTAMP '%s'" % arrived_before if arrived_before else '')
    return "SELECT *, CAST(ts AS DATE) AS day, hour(ts) AS hour FROM events WHERE " + where


def count(unit, arrived_before=None):
    return con.execute("SELECT count(*) FROM (%s)" % source(unit, arrived_before)).fetchone()[0]


def files(folder):
    return sum(1 for _, _, fs in os.walk(folder) for f in fs if f.endswith('.parquet'))


def stats(folder):
    return con.execute("SELECT count(*), count(DISTINCT event_id) FROM read_parquet('%s/**/*.parquet', hive_partitioning = true)" % folder).fetchone()


def write(folder, unit, arrived_before, mode):
    con.execute("COPY (%s) TO '%s' (FORMAT PARQUET, PARTITION_BY (%s)%s)" % (source(unit, arrived_before), folder, UNITS[unit][1], mode))


# ---- part 1: an early run misses the events that arrive late ---------------------------------------------------------------------
for unit, label, cutoffs in (('day', 'the day 2026-03-15', (('00:05 the next day', '2026-03-16 00:05:00'), ('06:00 the next day', '2026-03-16 06:00:00'))),
                             ('hour', 'the hour 08:00 of 2026-03-15', (('09:05 the same day', '2026-03-15 09:05:00'), ('10:00 the same day', '2026-03-15 10:00:00'), ('15:00 the same day', '2026-03-15 15:00:00')))):
    total = count(unit)
    print('unit: %s | %d events happened in it' % (label, total))
    for when, moment in cutoffs:
        n = count(unit, moment)
        print('arrived: %s | by %s | %d | still missing | %d | %.2f' % (unit, when, n, total - n, 100 * (total - n) / total))

# ---- part 2: the same job twice -----------------------------------------------------------------------------------------------
for name, mode in (('plain write', ''), ('append', ', APPEND'), ('overwrite', ', OVERWRITE_OR_IGNORE')):
    folder = os.path.join(work, name.replace(' ', '_'))
    for run in (1, 2):
        try:
            write(folder, 'day', '2026-03-16 06:00:00', mode)
            rows, distinct = stats(folder)
            print('rerun: %s | run %d | %d rows | %d files | %d different event ids' % (name, run, rows, files(folder), distinct))
        except duckdb.IOException as e:
            print('rerun: %s | run %d | failed | %s' % (name, run, str(e).replace(folder, '<folder>')))

# ---- part 3: an early run of the hour job, then the hour again --------------------------------------------------------------------
folder = os.path.join(work, 'repair')
write(folder, 'hour', '2026-03-15 09:05:00', ', OVERWRITE_OR_IGNORE')
early = stats(folder)[0]
write(folder, 'hour', '2026-03-15 15:00:00', ', OVERWRITE_OR_IGNORE')
rows, distinct = stats(folder)
print('repair: the 09:05 run wrote %d rows | the 15:00 run wrote the hour again | %d rows, %d files, %d different event ids | %d late events added' % (early, rows, files(folder), distinct, rows - early))

# ---- part 4: a table with a primary key -------------------------------------------------------------------------------------------
con.execute("CREATE TABLE daily (event_id VARCHAR PRIMARY KEY, user_id BIGINT, ts TIMESTAMP, event_type VARCHAR)")
for run in (1, 2):
    con.execute("INSERT OR REPLACE INTO daily SELECT event_id, user_id, ts, event_type FROM (%s)" % source('day'))
    print('upsert: run %d | %d rows' % (run, con.execute("SELECT count(*) FROM daily").fetchone()[0]))
try:
    con.execute("INSERT INTO daily SELECT event_id, user_id, ts, event_type FROM (%s)" % source('day'))
except duckdb.ConstraintException as e:
    print('insert: a plain insert of the same day | failed | %s' % str(e).split('\n')[0].split(' "')[0])
for folder_, _, names in os.walk(work, topdown=False):
    for f in names:
        os.remove(os.path.join(folder_, f))
    os.rmdir(folder_)
print('done: the folder is deleted')
