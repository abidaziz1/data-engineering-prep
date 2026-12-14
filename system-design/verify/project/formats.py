"""Write the same Brewline events in different file formats and measure the bytes. Nothing is timed.

The sizes are the real sizes of real files: DuckDB writes the CSV, JSON lines and Parquet, and fastavro writes the Avro.
The events are made-up (events.py), so the exact sizes belong to this data. The ratios between formats tell you where to look in yours.
"""
import os
import sys
import tempfile

import duckdb
import fastavro

import events as ev

con = duckdb.connect()
con.execute("SET threads = 1")            # one thread, so a file has the same bytes on every run
work = tempfile.mkdtemp(prefix='sd_formats_')
ev.load(con, work)
n = con.execute("SELECT count(*) FROM events").fetchone()[0]
print('events: %d rows, %d columns' % (n, len(ev.COLUMNS)))
print('events: %d users, %d sessions, %d days' % tuple(con.execute("SELECT count(DISTINCT user_id), count(DISTINCT session_id), count(DISTINCT CAST(ts AS DATE)) FROM events").fetchone()))


def size(path):
    return os.path.getsize(path)


def duck(name, label, select, options):
    path = os.path.join(work, name)
    con.execute("COPY (%s) TO '%s' (%s)" % (select, path, options))
    print('format: %s | %d | %.1f' % (label, size(path), size(path) / n))
    return path


ALL = "SELECT * FROM events"
duck('e.csv', 'csv', ALL, 'FORMAT CSV, HEADER')
duck('e.csv.gz', 'csv, gzip', ALL, 'FORMAT CSV, HEADER, COMPRESSION gzip')
duck('e.jsonl', 'json lines', ALL, 'FORMAT JSON')
duck('e.jsonl.gz', 'json lines, gzip', ALL, 'FORMAT JSON, COMPRESSION gzip')

SCHEMA = fastavro.parse_schema({
    'type': 'record', 'name': 'Event', 'fields': [
        {'name': 'event_id', 'type': 'string'}, {'name': 'session_id', 'type': 'string'}, {'name': 'user_id', 'type': 'long'},
        {'name': 'ts', 'type': {'type': 'long', 'logicalType': 'timestamp-millis'}},
        {'name': 'received_at', 'type': {'type': 'long', 'logicalType': 'timestamp-millis'}},
        {'name': 'event_type', 'type': 'string'}, {'name': 'screen', 'type': ['null', 'string']}, {'name': 'platform', 'type': 'string'},
        {'name': 'app_version', 'type': 'string'}, {'name': 'country', 'type': 'string'},
        {'name': 'store_id', 'type': ['null', 'int']}, {'name': 'sku', 'type': ['null', 'string']}, {'name': 'amount_cents', 'type': ['null', 'int']}]})
rows = [dict(zip(ev.COLUMNS, r)) for r in con.execute("SELECT * FROM events").fetchall()]
for codec, label in (('null', 'avro, no compression'), ('deflate', 'avro, deflate')):
    path = os.path.join(work, 'e_%s.avro' % codec)
    with open(path, 'wb') as f:
        fastavro.writer(f, SCHEMA, rows, codec=codec)
    print('format: %s | %d | %.1f' % (label, size(path), size(path) / n))

PQ = 'FORMAT PARQUET, COMPRESSION %s'
duck('e_none.parquet', 'parquet, no compression', ALL, PQ % 'uncompressed')
duck('e_snappy.parquet', 'parquet, snappy', ALL, PQ % 'snappy')
zstd = duck('e_zstd.parquet', 'parquet, zstd', ALL, PQ % 'zstd')
duck('e_uuid.parquet', 'parquet, zstd, ids as 16-byte uuid', "SELECT * REPLACE (CAST(event_id AS UUID) AS event_id, CAST(session_id AS UUID) AS session_id) FROM events", PQ % 'zstd')
duck('e_sorted.parquet', 'parquet, zstd, sorted by user and time', "SELECT * FROM events ORDER BY user_id, ts", PQ % 'zstd')

# where the bytes of the zstd file go, column by column, read from the footer of the file
cols = con.execute("SELECT path_in_schema, sum(total_compressed_size), sum(total_uncompressed_size) FROM parquet_metadata('%s') GROUP BY 1 ORDER BY 2 DESC" % zstd).fetchall()
total = sum(c[1] for c in cols)
for name, comp, raw in cols:
    print('column: %s | %d | %.1f | %.1f' % (name, comp, 100 * comp / total, comp / n))
print('columns: %d bytes of column data in the zstd file, %d bytes in the file' % (total, size(zstd)))

# how many different values each column has: a column with few values compresses to almost nothing
for name in ev.COLUMNS:
    d = con.execute("SELECT count(DISTINCT %s) FROM events" % name).fetchone()[0]
    print('distinct: %s | %d' % (name, d))
print('done: %d files, in a folder that is deleted now' % len(os.listdir(work)))
for f in os.listdir(work):
    os.remove(os.path.join(work, f))
os.rmdir(work)
sys.exit(0)
