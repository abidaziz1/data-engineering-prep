"""Write the same Brewline events as Parquet in different layouts, ask the same questions, and read what DuckDB says it opened.

Part 1 puts the events in folders by day, by hour and by five minutes. Part 2 writes one file twice, sorted two ways.
Part 3 compacts the small files of one day into one file. The numbers come from the files, from EXPLAIN ANALYZE and from the footers. Nothing is timed.
"""
import os
import re
import tempfile

import duckdb

import events as ev

con = duckdb.connect()
con.execute("SET threads = 1")             # one thread, so every file has the same bytes on every run
work = tempfile.mkdtemp(prefix='sd_layout_')
ev.load(con, work)
print('events: %d rows' % con.execute("SELECT count(*) FROM events").fetchone()[0])


def files_under(folder):
    return [os.path.join(r, f) for r, _, fs in os.walk(folder) for f in fs if f.endswith('.parquet')]


def reads(sql):
    """What EXPLAIN ANALYZE says about a query: files scanned, bytes read, rows that came out of the scan."""
    text = con.execute('EXPLAIN ANALYZE ' + sql).fetchall()[0][1]
    lines = [re.sub(r'[│╭╮╰╯─┒┎┚┖]', ' ', l).strip() for l in text.split('\n')]
    out = {}
    for l in lines:
        for key in ('Scanning Files', 'Total Files Read', 'Data Read'):
            if l.startswith(key + ':'):
                out[key] = l.split(':', 1)[1].strip()
    return out


# ---- part 1: three folder layouts -------------------------------------------------------------------------------------------
LAYOUTS = [('by day', 'day'), ('by hour', 'day, hour'), ('by five minutes', 'day, hour, five')]
for name, parts in LAYOUTS:
    folder = os.path.join(work, name.replace(' ', '_'))
    con.execute("COPY (SELECT *, CAST(ts AS DATE) AS day, hour(ts) AS hour, minute(ts) // 5 AS five FROM events) "
                "TO '%s' (FORMAT PARQUET, COMPRESSION zstd, PARTITION_BY (%s))" % (folder, parts))
    sizes = [os.path.getsize(f) for f in files_under(folder)]
    print('layout: %s | %d | %d | %d | %d | %d' % (name, len(sizes), sum(sizes), sum(sizes) // len(sizes), min(sizes), max(sizes)))

for name, _ in LAYOUTS[1:]:
    folder = os.path.join(work, name.replace(' ', '_'))
    for f in sorted(files_under(folder))[:3]:
        print('tree: %s | %s | %d' % (name, os.path.relpath(f, folder), os.path.getsize(f)))
users = [r[0] for r in con.execute("SELECT user_id FROM events GROUP BY 1 HAVING count(*) BETWEEN 25 AND 35 ORDER BY 1").fetchall()]
USER = users[len(users) // 2]              # a user with about 30 events, from the middle of the range of user ids
# the files that hold the events of one user: an erasure request has to rewrite every one of them
for name, _ in LAYOUTS:
    folder = os.path.join(work, name.replace(' ', '_'))
    held = [r[0] for r in con.execute("SELECT DISTINCT filename FROM read_parquet('%s/**/*.parquet', hive_partitioning = true, filename = true) WHERE user_id = %d" % (folder, USER)).fetchall()]
    print('erase: %s | %d | %d | %d' % (name, len(held), len(files_under(folder)), sum(os.path.getsize(f) for f in held)))
for name, parts in LAYOUTS:
    scan = "read_parquet('%s/**/*.parquet', hive_partitioning = true)" % os.path.join(work, name.replace(' ', '_'))
    hour = 'hour(ts) = 8' if parts == 'day' else 'hour = 8'          # the by-day folders have no hour column to prune on
    for label, where in (('one day', "day = '2026-03-15'"), ('one hour', "day = '2026-03-15' AND " + hour), ('one user, all month', 'user_id = %d' % USER)):
        r = reads('SELECT event_type, count(*) FROM %s WHERE %s GROUP BY 1' % (scan, where))      # a query that has to read a column
        matched = con.execute('SELECT count(*) FROM %s WHERE %s' % (scan, where)).fetchone()[0]
        print('query: %s | %s | %s of %d | %s | %d' % (name, label, r['Total Files Read'], len(files_under(os.path.join(work, name.replace(' ', '_')))), r['Data Read'], matched))

# ---- part 2: one file, written twice with a different sort order ------------------------------------------------------------
RG = 10000
for name, order in (('in arrival order', 'received_at, event_id'), ('sorted by user', 'user_id, ts')):
    path = os.path.join(work, name.replace(' ', '_') + '.parquet')
    con.execute("COPY (SELECT * FROM events ORDER BY %s) TO '%s' (FORMAT PARQUET, COMPRESSION zstd, ROW_GROUP_SIZE %d)" % (order, path, RG))
    groups = con.execute("SELECT count(DISTINCT row_group_id) FROM parquet_metadata('%s')" % path).fetchone()[0]
    for label, where, col, lo, hi in (('one user', 'user_id = %d' % USER, 'user_id', str(USER), str(USER)),
                                      ('one hour', "ts >= TIMESTAMP '2026-03-15 08:00:00' AND ts < TIMESTAMP '2026-03-15 09:00:00'", 'ts', '2026-03-15 08:00:00', '2026-03-15 08:59:59.999')):
        # a row group can be skipped when the min and the max in its footer rule the filter out
        if col == 'user_id':
            kept = [r[0] for r in con.execute("SELECT row_group_id FROM parquet_metadata('%s') WHERE path_in_schema = 'user_id' AND CAST(stats_min AS BIGINT) <= %s AND CAST(stats_max AS BIGINT) >= %s" % (path, lo, hi)).fetchall()]
        else:
            kept = [r[0] for r in con.execute("SELECT row_group_id FROM parquet_metadata('%s') WHERE path_in_schema = 'ts' AND CAST(stats_min AS TIMESTAMP) <= TIMESTAMP '%s' AND CAST(stats_max AS TIMESTAMP) >= TIMESTAMP '%s'" % (path, hi, lo)).fetchall()]
        # the bytes of the two columns that the question needs (event_type and the filter column) in the groups that stay, from the footer.
        # The engine's own "Data Read" is not quoted here: it differs from run to run when many groups are scanned.
        need = con.execute("SELECT coalesce(sum(total_compressed_size), 0) FROM parquet_metadata('%s') WHERE path_in_schema IN ('event_type', '%s') AND row_group_id IN (%s)"
                           % (path, col, ','.join(str(k) for k in kept) or '-1')).fetchone()[0]
        print('sort: %s | %s | %d | %d | %d' % (name, label, groups, len(kept), need))

# ---- part 3: compact the small files of one day -------------------------------------------------------------------------------
day = os.path.join(work, 'by_five_minutes', 'day=2026-03-15')
before = files_under(day)
con.execute("COPY (SELECT * FROM read_parquet('%s/**/*.parquet', hive_partitioning = true)) TO '%s' (FORMAT PARQUET, COMPRESSION zstd)" % (day, os.path.join(work, 'compacted.parquet')))
print('compact: day 2026-03-15 | %d | %d | 1 | %d' % (len(before), sum(os.path.getsize(f) for f in before), os.path.getsize(os.path.join(work, 'compacted.parquet'))))

for folder, _, names in os.walk(work, topdown=False):
    for f in names:
        os.remove(os.path.join(folder, f))
    os.rmdir(folder)
print('done: the folder is deleted')
