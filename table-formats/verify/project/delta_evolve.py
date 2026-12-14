"""Changing the table itself in Delta: a write that does not fit is refused, a write that brings a new column can extend the schema,
a constraint refuses bad rows, and a new partitioning means a rewrite.

Starts from the table of delta_tour.py (three days, 150 orders).
"""
import json
import pathlib

import pyarrow as pa
from deltalake import DeltaTable, write_deltalake

import lakes
import shop

PATH = 'lake/delta/orders'
ROOT = pathlib.Path(PATH)
table = lakes.delta_orders(path=PATH)


def rows(t):
    return t.to_pyarrow_dataset().to_table().num_rows


def columns(t):
    return ', '.join(f.name for f in t.schema().fields)


def commit(version):
    actions = [json.loads(line) for line in (ROOT / '_delta_log' / ('%020d.json' % version)).read_text().splitlines()]
    return actions


def kinds(version):
    actions = commit(version)
    return ', '.join('%d %s' % (len([a for a in actions if k in a]), k) for k in ('metaData', 'protocol', 'add', 'remove') if [a for a in actions if k in a])


def line(error):
    return '%s: %s' % (type(error).__name__, str(error).strip().split('\n')[0][:150])


def protocol(t):
    p = t.protocol()
    return 'reader %d, writer %d' % (p.min_reader_version, p.min_writer_version)


print('start: version %d | %d rows | columns %s | protocol %s' % (table.version(), rows(table), columns(table), protocol(table)))

# 1. A write with a column that the table does not have is refused. So is a column of the wrong type.
day4 = shop.with_day(shop.orders(4))
with_channel = day4.append_column('channel', pa.array(['app' if i % 2 else 'counter' for i in range(day4.num_rows)], pa.string()))
try:
    write_deltalake(PATH, with_channel, partition_by=['ordered_day'], mode='append')
except Exception as error:
    print('enforce: an extra column | %s' % line(error))
wrong_type = day4.set_column(day4.schema.get_field_index('total_cents'), 'total_cents', pa.array(['n/a'] * day4.num_rows, pa.string()))
try:
    write_deltalake(PATH, wrong_type, partition_by=['ordered_day'], mode='append')
except Exception as error:
    print('enforce: total_cents as text that is no number | %s' % line(error))
table = DeltaTable(PATH)
print('enforce: the table is still at version %d with %d rows' % (table.version(), rows(table)))

# 2. The same write with schema_mode merge changes the schema in the same commit that adds the data.
write_deltalake(PATH, with_channel, partition_by=['ordered_day'], mode='append', schema_mode='merge')
table = DeltaTable(PATH)
channel = pa.table(table.to_pyarrow_dataset().to_table()).column('channel')
print('merge schema: version %d | actions %s' % (table.version(), kinds(table.version())))
print('merge schema: columns %s' % columns(table))
print('merge schema: %d rows | channel is null in %d and filled in %d' % (rows(table), channel.null_count, len(channel) - channel.null_count))
old = [a['add']['path'] for v in (0, 1, 2) for a in commit(v) if 'add' in a]
live = set(u.split(PATH + '/')[-1] for u in table.file_uris())
print('merge schema: the %d files of versions 0 to 2 are %s' % (len(old), 'all still live and untouched' if set(old) <= live else 'not all live'))

# 3. A constraint is checked on every write, from now on.
before = protocol(table)
table.alter.add_constraint({'positive_total': 'total_cents > 0'})
table = DeltaTable(PATH)
print('constraint: version %d | protocol %s before and %s after' % (table.version(), before, protocol(table)))
bad = shop.with_day(shop.orders(5, count=3)).append_column('channel', pa.array(['app'] * 3, pa.string()))
bad = bad.set_column(bad.schema.get_field_index('total_cents'), 'total_cents', pa.array([500, 0, 700], pa.int64()))
try:
    write_deltalake(PATH, bad, partition_by=['ordered_day'], mode='append')
except Exception as error:
    print('constraint: a batch with one total of 0 | %s' % line(error))
table = DeltaTable(PATH)
print('constraint: the table is still at version %d with %d rows' % (table.version(), rows(table)))

# 4. A new partitioning is a new table. Every file is written again, and the old files are only removed from the log.
files_before = len(table.file_uris())
write_deltalake(PATH, pa.table(table.to_pyarrow_dataset().to_table()), partition_by=['store_id'], mode='overwrite', schema_mode='overwrite')
table = DeltaTable(PATH)
actions = commit(table.version())
print('repartition: version %d | partitioned by %s | %s' % (table.version(), ', '.join(table.metadata().partition_columns), kinds(table.version())))
print('repartition: %d files before and %d files after | the table has %d rows' % (files_before, len(table.file_uris()), rows(table)))
print('repartition: version %d still reads %d rows, because its files were not deleted | %d data files are on disk' % (table.version() - 1, rows(DeltaTable(PATH, version=table.version() - 1)), len(list(ROOT.rglob('*.parquet')))))
