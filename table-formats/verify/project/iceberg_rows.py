"""Changing rows in an Iceberg table: time travel, a delete, an upsert that brings a deleted order back, a tag, a rollback and the delete of a whole day.

Starts from the table of iceberg_tour.py (three days, 150 orders).
"""
import pathlib

import pyarrow as pa
from pyiceberg.expressions import And, EqualTo, GreaterThanOrEqual, LessThan

import lakes
import shop

catalog, table = lakes.iceberg_orders()
LOCATION = table.location()


def reload():
    return catalog.load_table('sales.orders')


def commits():
    """Every commit writes one metadata file, so the files count the commits (the first one created the table)."""
    return len(list(pathlib.Path(LOCATION.replace('file://', '')).joinpath('metadata').glob('*.metadata.json')))


def rel(uri):
    return uri.replace(LOCATION + '/', '')


def rows(t, **kw):
    return len(t.scan(**kw).to_arrow())


def order_ids(t):
    return set(t.scan().to_arrow().column('order_id').to_pylist())


def entries(t):
    """Every entry of every manifest of the current snapshot, deleted ones included, as (status, file, records). They are sorted, because the manifests of one commit have no fixed order."""
    out = []
    for m in t.current_snapshot().manifests(t.io):
        for e in m.fetch_manifest_entry(t.io, discard_deleted=False):
            out.append((e.status.name, rel(e.data_file.file_path), e.data_file.record_count))
    return sorted(out, key=lambda x: (x[2] == 0, x[1].split('/')[1], x[0] == 'DELETED'))


# 1. Every append made a snapshot, and a snapshot can be read as it was.
for s in table.snapshots():
    print('time travel: snapshot with sequence %d holds %d rows' % (s.sequence_number, rows(table, snapshot_id=s.snapshot_id)))
first, third = table.snapshots()[0].snapshot_id, table.snapshots()[2].snapshot_id

# 2. Order 5 was entered twice. Delete it.
table.delete(EqualTo('order_id', 5))
table = reload()
s = table.current_snapshot().summary.additional_properties
print('delete: order 5 | %d rows now | operation %s | data files deleted %s, added %s | records deleted %s, added %s' % (
    rows(table), table.current_snapshot().summary.operation.value, s['deleted-data-files'], s['added-data-files'], s['deleted-records'], s['added-records']))
print('delete: the new snapshot lists %d manifests' % len(table.current_snapshot().manifests(table.io)))
for status, path, records in entries(table):
    print('entry: %s | %s | %d records' % (status, path, records))

# 3. A batch of status changes for orders 1 to 10 arrives from a source that never heard of the delete, together with 5 new orders of day 4.
changes = shop.with_status(shop.orders(1, count=10), set(range(1, 11)), 'SHIPPED')
batch = pa.concat_tables([changes, shop.orders(4, count=5)])
before = len(table.snapshots())
commits_before = commits()
result = table.upsert(batch, join_cols=['order_id'])
table = reload()
print('upsert: %d rows in | updated %d | inserted %d | the table has %d rows' % (batch.num_rows, result.rows_updated, result.rows_inserted, rows(table)))
print('upsert: one call made %d snapshots in %d commit | %s' % (len(table.snapshots()) - before, commits() - commits_before, ', '.join(s.summary.operation.value for s in table.snapshots()[before:])))
print('upsert: order 5 is %s' % ('back in the table' if 5 in order_ids(table) else 'still gone'))

# 4. Name the snapshot before the upsert, and go back to it.
before_upsert = table.snapshots()[before - 1].snapshot_id
table.manage_snapshots().create_tag(before_upsert, 'before-upsert').commit()
table = reload()
print('tag: before-upsert names snapshot with sequence %d and reads %d rows' % (table.snapshot_by_id(before_upsert).sequence_number, rows(table, snapshot_id=table.snapshot_by_name('before-upsert').snapshot_id)))
table.manage_snapshots().rollback_to_snapshot(before_upsert).commit()
table = reload()
print('rollback: the table has %d rows, order 5 is %s, and it still keeps %d snapshots' % (rows(table), 'back' if 5 in order_ids(table) else 'gone', len(table.snapshots())))

# 5. What a reader can see between two snapshots.
changed = table.incremental_append_scan(from_snapshot_id_exclusive=first, to_snapshot_id_inclusive=third).to_arrow()
print('incremental: the appends after snapshot 1 up to snapshot 3 hold %d rows' % len(changed))

# 6. Delete a whole day. Every row of the file matches, so the file only leaves the metadata.
day3 = And(GreaterThanOrEqual('ordered_at', '2026-03-03T00:00:00+00:00'), LessThan('ordered_at', '2026-03-04T00:00:00+00:00'))
table.delete(day3)
table = reload()
s = table.current_snapshot().summary.additional_properties
print('drop day: %d rows now | operation %s | data files deleted %s, added %s | records deleted %s, added %s' % (
    rows(table), table.current_snapshot().summary.operation.value, s['deleted-data-files'], s.get('added-data-files', '0'), s['deleted-records'], s.get('added-records', '0')))
