"""Keeping an Iceberg table healthy: a stream of tiny appends, a rewrite that joins the small files, expired snapshots, files that no snapshot lists, and the erasure of one customer.

Starts from an empty orders table. PyIceberg 0.12 has no rewrite_data_files and its expire_snapshots deletes no files,
so the rewrite is a read and an overwrite, and the cleanup of the files is a walk over the folder that this program does itself.
"""
import datetime
import pathlib

import duckdb
from pyiceberg.expressions import And, EqualTo, GreaterThanOrEqual, LessThan

import lakes
import shop

catalog, table = lakes.iceberg_orders(days=())
LOCATION = table.location()
ROOT = pathlib.Path(LOCATION.replace('file://', ''))


def reload():
    return catalog.load_table('sales.orders')


def rel(uri):
    return uri.replace(LOCATION + '/', '')


def on_disk():
    """The files of the table folder by kind."""
    files = [p for p in ROOT.rglob('*') if p.is_file()]
    return {
        'data files': sorted(p for p in files if p.suffix == '.parquet'),
        'manifests': sorted(p for p in files if p.name.endswith('.avro') and not p.name.startswith('snap-')),
        'manifest lists': sorted(p for p in files if p.name.startswith('snap-')),
        'metadata files': sorted(p for p in files if p.name.endswith('.metadata.json')),
    }


def say_disk(label):
    print('%s: on disk %s' % (label, ', '.join('%d %s' % (len(v), k) for k, v in on_disk().items())))


def listed(t):
    """Every file that some snapshot of the table still lists: its manifest list, its manifests and its data files."""
    keep = set()
    for s in t.snapshots():
        keep.add(rel(s.manifest_list))
        for m in s.manifests(t.io):
            keep.add(rel(m.manifest_path))
            for e in m.fetch_manifest_entry(t.io, discard_deleted=True):
                keep.add(rel(e.data_file.file_path))
    return keep


def orphans(t):
    keep = listed(t)
    return [p for kind in ('data files', 'manifests', 'manifest lists') for p in on_disk()[kind] if str(p.relative_to(ROOT)) not in keep]


def expire_all_but_current(t):
    t.maintenance.expire_snapshots().older_than(datetime.datetime.now() + datetime.timedelta(minutes=1)).commit()
    return reload()


def customer_rows_on_disk(customer):
    """The rows of one customer that a plain read of the Parquet files in the data folder finds, and the number of files that hold them. No table, no snapshot, no metadata."""
    con = duckdb.connect()
    return con.execute(
        "select count(*), count(distinct filename) from read_parquet('%s/data/**/*.parquet', filename = true) where customer_id = %d" % (ROOT, customer)).fetchone()


# 1. A stream writes five orders every time. 60 batches, 20 for each day.
for k in range(60):
    table.append(shop.orders(1 + k // 20, first=5 * k + 1, count=5))
table = reload()
files = table.inspect.files().to_pylist()
day2 = And(GreaterThanOrEqual('ordered_at', '2026-03-02T00:00:00+00:00'), LessThan('ordered_at', '2026-03-03T00:00:00+00:00'))
print('stream: 60 appends | %d data files | %d snapshots | %d rows' % (len(files), len(table.snapshots()), len(table.scan().to_arrow())))
print('stream: a data file holds %d rows | together the files hold %d bytes' % (files[0]['record_count'], sum(f['file_size_in_bytes'] for f in files)))
print('stream: the current snapshot lists %d manifests' % len(table.current_snapshot().manifests(table.io)))
print('stream: a query for the orders of one day opens %d of %d files' % (len(list(table.scan(row_filter=day2).plan_files())), len(files)))
say_disk('stream')

# 2. Join the small files. This reads the table and writes it again, one file for each day.
before_rewrite = table.current_snapshot().snapshot_id
table.overwrite(table.scan().to_arrow().sort_by('order_id'))
table = reload()
files = table.inspect.files().to_pylist()
print('rewrite: the table has %d data files now, with %s rows' % (len(files), ' and '.join(str(f['record_count']) for f in sorted(files, key=lambda f: f['file_path']))))
print('rewrite: the snapshots are %d now, the last two are %s' % (len(table.snapshots()), ' and '.join(s.summary.operation.value for s in table.snapshots()[-2:])))
print('rewrite: a query for one day opens %d of %d files' % (len(list(table.scan(row_filter=day2).plan_files())), len(files)))
say_disk('rewrite')
print('rewrite: no file was deleted, the %d small files are still listed by the old snapshots | %d files are listed by no snapshot' % (len(on_disk()['data files']) - len(files), len(orphans(table))))
print('rewrite: time travel to the snapshot before the rewrite still reads %d rows' % len(table.scan(snapshot_id=before_rewrite).to_arrow()))

# 3. Expire the old snapshots. Their metadata goes, and with it the way back to the old state.
first = table.snapshots()[0].snapshot_id
table = expire_all_but_current(table)
print('expire: %d snapshot is left' % len(table.snapshots()))
try:
    table.scan(snapshot_id=first).to_arrow()
    print('expire: time travel to the first snapshot still works')
except Exception as error:
    print('expire: time travel to the first snapshot fails | %s: %s' % (type(error).__name__, str(error).split('\n')[0][:90]))
say_disk('expire')
lost = orphans(table)
print('expire: %d files on disk are listed by no snapshot now | %d of them are data files' % (len(lost), len([p for p in lost if p.suffix == '.parquet'])))
print('expire: a query for one day opens %d of %d files' % (len(list(table.scan(row_filter=day2).plan_files())), len(table.inspect.files())))

# 4. Delete the orphans. A writer that is still busy has files in the folder that no snapshot lists yet, so a real cleanup skips every file younger than a few days.
for p in lost:
    p.unlink()
table = reload()
say_disk('cleanup')
print('cleanup: the table still reads %d rows | %d orphans left' % (len(table.scan().to_arrow()), len(orphans(table))))
print('cleanup: a query for one day opens %d of %d files' % (len(list(table.scan(row_filter=day2).plan_files())), len(table.inspect.files())))

# 5. A customer asks to be forgotten. Customer 7 has orders on every day.
had = len(table.scan(row_filter=EqualTo('customer_id', 7)).to_arrow())
before = table.current_snapshot().snapshot_id
table.delete(EqualTo('customer_id', 7))
table = reload()
s = table.current_snapshot().summary.additional_properties
print('erase: customer 7 had %d orders | the delete made one %s snapshot | data files deleted %s, added %s | records deleted %s, added %s' % (
    had, table.current_snapshot().summary.operation.value, s['deleted-data-files'], s['added-data-files'], s['deleted-records'], s['added-records']))
print('erase: the table reads %d rows, %d of customer 7' % (len(table.scan().to_arrow()), len(table.scan(row_filter=EqualTo('customer_id', 7)).to_arrow())))
print('erase: time travel to the snapshot before the delete reads %d orders of customer 7' % len(table.scan(snapshot_id=before, row_filter=EqualTo('customer_id', 7)).to_arrow()))
rows, n_files = customer_rows_on_disk(7)
print('erase: a plain read of the Parquet files finds %d orders of customer 7 in %d files' % (rows, n_files))

# 6. The delete is not the end. Expire the snapshot before it, then delete the files that nothing lists.
table = expire_all_but_current(table)
for p in orphans(table):
    p.unlink()
table = reload()
rows, n_files = customer_rows_on_disk(7)
print('erase: after expire and cleanup a plain read of the files finds %d orders of customer 7 | the table reads %d rows' % (rows, len(table.scan().to_arrow())))
try:
    table.scan(snapshot_id=before).to_arrow()
except Exception as error:
    print('erase: time travel to the snapshot before the delete fails | %s' % type(error).__name__)
say_disk('erase')
