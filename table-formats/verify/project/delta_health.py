"""Keeping a Delta table healthy: a stream of tiny appends, a checkpoint, a compaction, vacuum, and the erasure of one customer.

Starts from an empty orders table. One write creates it, the stream does the rest.
"""
import json
import pathlib

import duckdb
import pyarrow as pa
import pyarrow.parquet as pq
from deltalake import DeltaTable, write_deltalake

import lakes
import shop

PATH = 'lake/delta/orders'
ROOT = pathlib.Path(PATH)
LOG = ROOT / '_delta_log'


def data_files():
    return sorted((p for p in ROOT.rglob('*.parquet') if '_delta_log' not in p.parts), key=str)


def rows(t, **kw):
    return t.to_pyarrow_dataset().to_table(**kw).num_rows


def say_disk(label):
    print('%s: on disk %d data files, %d log files, %d checkpoint files' % (label, len(data_files()), len(list(LOG.glob('*.json'))), len(list(LOG.glob('*.checkpoint.parquet')))))


def day_filter(day):
    return "ordered_day = '2026-03-%02d'" % day


def checkpoint_actions(version):
    """What the checkpoint file of one version holds: the number of actions of each kind, and the size of the file in KB."""
    path = LOG / ('%020d.checkpoint.parquet' % version)
    cp = pq.read_table(path)
    actions = {name: len([v for v in cp.column(name).to_pylist() if v is not None]) for name in ('add', 'remove', 'metaData', 'protocol') if name in cp.column_names}
    return actions, round(path.stat().st_size / 1000)


def customer_rows_on_disk(customer):
    """The rows of one customer that a plain read of the Parquet files in the table folder finds, and the number of files that hold them. No log, no version."""
    con = duckdb.connect()
    return con.execute("select count(*), count(distinct filename) from read_parquet('%s/ordered_day=*/*.parquet', filename = true) where customer_id = %d" % (ROOT.resolve(), customer)).fetchone()


# 1. A stream writes five orders every time. 60 batches, 20 for each day.
for k in range(60):
    write_deltalake(PATH, shop.with_day(shop.orders(1 + k // 20, first=5 * k + 1, count=5)), partition_by=['ordered_day'], mode='append')
table = DeltaTable(PATH)
sizes = [p.stat().st_size for p in data_files()]
print('stream: 60 appends | %d data files | %d versions | %d rows' % (len(table.file_uris()), table.version() + 1, rows(table)))
print('stream: a data file holds 5 rows | together the files hold %d bytes' % sum(sizes))
print('stream: a query for the orders of one day opens %d of %d files' % (len(table.file_uris(file_pruning_predicate=day_filter(2))), len(table.file_uris())))
say_disk('stream')

# 2. A checkpoint writes the live files of version 59 into one Parquet file. A reader starts there and reads only the commits after it.
table.create_checkpoint()
actions, kb = checkpoint_actions(table.version())
print('checkpoint: version %d | %s | the file is about %d KB' % (table.version(), ', '.join('%d %s' % (n, k) for k, n in actions.items()), kb))
print('checkpoint: _last_checkpoint says %s' % json.loads((LOG / '_last_checkpoint').read_text())['version'])
say_disk('checkpoint')

# 3. Join the small files. The old files are removed from the log. They stay on disk.
result = table.optimize.compact()
table = DeltaTable(PATH)
info = json.loads((LOG / ('%020d.json' % table.version())).read_text().splitlines()[0])['commitInfo']
print('compact: version %d | %s | %d files removed, %d added | the table has %d data files in the log and %d rows' % (
    table.version(), info['operation'], result['numFilesRemoved'], result['numFilesAdded'], len(table.file_uris()), rows(table)))
removes = [json.loads(line)['remove'] for line in (LOG / ('%020d.json' % table.version())).read_text().splitlines() if '"remove"' in line]
print('compact: dataChange is %s in all %d remove actions, so a streaming reader does not see the compaction as new data' % (sorted({r['dataChange'] for r in removes}), len(removes)))
print('compact: a query for one day opens %d of %d files' % (len(table.file_uris(file_pruning_predicate=day_filter(2))), len(table.file_uris())))
print('compact: time travel to version %d still reads %d rows' % (table.version() - 1, rows(DeltaTable(PATH, version=table.version() - 1))))
table.create_checkpoint()
actions, kb = checkpoint_actions(table.version())
print('compact: a second checkpoint at version %d | %s | the file is about %d KB' % (table.version(), ', '.join('%d %s' % (n, k) for k, n in actions.items()), kb))
say_disk('compact')
compact_version = table.version()

# 4. Vacuum deletes the files that the log no longer lists. It does not delete anything that is younger than the retention time, 168 hours by default.
print('vacuum: a dry run lists %d files | the retention time is 168 hours' % len(table.vacuum(dry_run=True)))
try:
    table.vacuum(retention_hours=0, dry_run=True)
except Exception as error:
    print('vacuum: retention of 0 hours | %s: %s' % (type(error).__name__, str(error).strip().split('\n')[0][:140]))
print('vacuum: with the check switched off, a dry run lists %d files' % len(table.vacuum(retention_hours=0, enforce_retention_duration=False, dry_run=True)))
deleted = table.vacuum(retention_hours=0, enforce_retention_duration=False, dry_run=False)
table = DeltaTable(PATH)
ops = [json.loads((LOG / ('%020d.json' % v)).read_text().splitlines()[0])['commitInfo']['operation'] for v in (table.version() - 1, table.version())]
print('vacuum: %d files deleted | the log got the commits %s' % (len(deleted), ' and '.join(ops)))
say_disk('vacuum')
print('vacuum: the table reads %d rows | a query for one day opens %d of %d files' % (rows(table), len(table.file_uris(file_pruning_predicate=day_filter(2))), len(table.file_uris())))
try:
    rows(DeltaTable(PATH, version=compact_version - 1))
    print('vacuum: time travel to version %d still works' % (compact_version - 1))
except Exception as error:
    print('vacuum: time travel to version %d fails | %s' % (compact_version - 1, type(error).__name__))

# 5. A customer asks to be forgotten. Customer 7 has orders on every day.
before = table.version()
count_before = customer_rows_on_disk(7)[0]
table.delete('customer_id = 7')
table = DeltaTable(PATH)
info = json.loads((LOG / ('%020d.json' % table.version())).read_text().splitlines()[0])['commitInfo']
m = info['operationMetrics']
print('erase: customer 7 had %d orders | %s | files removed %s, added %s | rows deleted %s, copied %s' % (count_before, info['operation'], m['num_removed_files'], m['num_added_files'], m['num_deleted_rows'], m['num_copied_rows']))
print('erase: the table reads %d rows' % rows(table))
print('erase: time travel to version %d reads %d rows' % (before, rows(DeltaTable(PATH, version=before))))
found, n = customer_rows_on_disk(7)
print('erase: a plain read of the Parquet files finds %d orders of customer 7 in %d files' % (found, n))

# 6. The delete is not the end. Vacuum deletes the old files, and with them the way back.
say_disk('erase before vacuum')
table.vacuum(retention_hours=0, enforce_retention_duration=False, dry_run=False)
table = DeltaTable(PATH)
found, n = customer_rows_on_disk(7)
print('erase: after vacuum a plain read of the files finds %d orders of customer 7 | the table reads %d rows' % (found, rows(table)))
try:
    rows(DeltaTable(PATH, version=before))
    print('erase: time travel to version %d still works' % before)
except Exception as error:
    print('erase: time travel to version %d fails | %s' % (before, type(error).__name__))
say_disk('erase')
