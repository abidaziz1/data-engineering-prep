"""Changing rows in a Delta table: time travel, a delete, an update, a merge that brings a deleted order back, a restore, the delete of a whole day, and the change data feed.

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


def order_ids(t):
    return set(t.to_pyarrow_dataset().to_table().column('order_id').to_pylist())


def commit(version):
    """The actions of one log file: (commitInfo, adds, removes)."""
    actions = [json.loads(line) for line in (ROOT / '_delta_log' / ('%020d.json' % version)).read_text().splitlines()]
    return actions[0]['commitInfo'], [a['add'] for a in actions if 'add' in a], [a['remove'] for a in actions if 'remove' in a]


def describe(version):
    info, adds, removes = commit(version)
    m = info['operationMetrics']
    return 'version %d | %s | removes %d files, adds %d files | %s' % (
        version, info['operation'], len(removes), len(adds), ', '.join('%s %s' % (k.replace('num_', '').replace('_', ' '), m[k]) for k in sorted(m) if k.startswith('num_') and k.endswith('rows')))


# 1. Every commit made a version, and a version can be read as it was.
for v in range(table.version() + 1):
    print('time travel: version %d holds %d rows' % (v, rows(DeltaTable(PATH, version=v))))

# 2. Order 5 was entered twice. Delete it.
table.delete('order_id = 5')
table = DeltaTable(PATH)
print('delete: order 5 | %d rows now' % rows(table))
print('delete: %s' % describe(table.version()))
info, adds, removes = commit(table.version())
print('delete: a remove action holds %s' % ', '.join(sorted(removes[0])))
print('delete: the file added holds %d records' % json.loads(adds[0]['stats'])['numRecords'])

# 3. A status change for orders 1 to 10.
table.update(updates={'status': "'SHIPPED'"}, predicate='order_id <= 10')
table = DeltaTable(PATH)
print('update: orders 1 to 10 are SHIPPED | %d of them are in the table' % len([i for i in order_ids(table) if i <= 10]))
print('update: %s' % describe(table.version()))

# 4. The same batch of changes arrives from a source that never heard of the delete, together with 5 new orders of day 4.
changes = shop.with_day(shop.with_status(shop.orders(1, count=10), set(range(1, 11)), 'SHIPPED'))
batch = pa.concat_tables([changes, shop.with_day(shop.orders(4, count=5))])
before_merge = table.version()
table = DeltaTable(PATH)
result = (table.merge(source=batch, predicate='t.order_id = s.order_id and t.ordered_day = s.ordered_day', source_alias='s', target_alias='t')
          .when_matched_update_all().when_not_matched_insert_all().execute())
table = DeltaTable(PATH)
print('merge: %d rows in | updated %d | inserted %d | the table has %d rows' % (batch.num_rows, result['num_target_rows_updated'], result['num_target_rows_inserted'], rows(table)))
print('merge: one call made %d version | %s' % (table.version() - before_merge, describe(table.version()).split(' | ')[1]))
print('merge: order 5 is %s' % ('back in the table' if 5 in order_ids(table) else 'still gone'))

# 5. Go back to the version before the merge. The restore is a new commit, and the old versions stay.
table.restore(before_merge)
table = DeltaTable(PATH)
print('restore: version %d | the table has %d rows, order 5 is %s | the log has %d versions' % (table.version(), rows(table), 'back' if 5 in order_ids(table) else 'gone', table.version() + 1))
print('restore: %s' % commit(table.version())[0]['operation'])

# 6. What a reader sees between two versions: the files that the commits added.
adds_after_0 = [a for v in (1, 2) for a in commit(v)[1] if a['dataChange']]
print('incremental: the commits after version 0 up to version 2 added %d files with %d rows' % (len(adds_after_0), sum(json.loads(a['stats'])['numRecords'] for a in adds_after_0)))

# 7. Delete a whole day. Every file of the partition matches, so no data file is written.
table.delete("ordered_day = '2026-03-03'")
table = DeltaTable(PATH)
print('drop day: %d rows now | %s' % (rows(table), describe(table.version())))
info, adds, removes = commit(table.version())
print('drop day: the data file is %s' % ('still on disk' if (ROOT / removes[0]['path']).exists() else 'gone'))

# 8. A table that records its changes. The log of this one gets change files in a folder of their own.
CDF = 'lake/delta/orders_cdf'
write_deltalake(CDF, shop.with_day(shop.orders(1, count=10)), partition_by=['ordered_day'], configuration={'delta.enableChangeDataFeed': 'true'})
t = DeltaTable(CDF)
t.update(updates={'status': "'SHIPPED'"}, predicate='order_id <= 3')
t = DeltaTable(CDF)
t.delete('order_id = 10')
t = DeltaTable(CDF)
feed = pa.table(t.load_cdf(starting_version=0).read_all())
changes = sorted(zip(feed.column('_commit_version').to_pylist(), feed.column('_change_type').to_pylist(), feed.column('order_id').to_pylist(), feed.column('status').to_pylist()))
print('feed: %d changes in %d versions' % (len(changes), t.version() + 1))
for version, kind, order_id, status in changes:
    if version > 0 and order_id in (1, 2, 3, 10):
        print('change: version %d | %s | order %d | %s' % (version, kind, order_id, status))
print('feed: the first %d changes are the inserts of version 0' % len([c for c in changes if c[0] == 0]))
print('feed: %d files are in the change folder' % len(list((pathlib.Path(CDF) / '_change_data').rglob('*.parquet'))))
