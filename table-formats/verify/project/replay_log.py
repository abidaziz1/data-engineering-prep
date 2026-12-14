"""Reading a Delta table by hand: replay the log to the live files of every version, starting at a checkpoint when there is one, and compare with delta-rs.

The table has ten versions: appends, a delete, an update, a merge, a checkpoint, two more appends, a compaction and the delete of a whole day.
"""
import json
import pathlib

import pyarrow as pa
import pyarrow.parquet as pq
from deltalake import DeltaTable, write_deltalake

import lakes
import shop

PATH = 'lake/delta/orders'
ROOT = pathlib.Path(PATH)
LOG = ROOT / '_delta_log'


def replay(path, version):
    """The live files of a Delta table at one version, as {path: add action}. Returns (files, version where the replay started)."""
    log = pathlib.Path(path) / '_delta_log'
    checkpoints = sorted(int(p.name.split('.')[0]) for p in log.glob('*.checkpoint.parquet') if int(p.name.split('.')[0]) <= version)
    live, start = {}, -1
    if checkpoints:
        start = checkpoints[-1]
        for add in pq.read_table(log / ('%020d.checkpoint.parquet' % start), columns=['add']).column('add').to_pylist():
            if add is not None:
                live[add['path']] = add
    for v in range(start + 1, version + 1):
        for line in (log / ('%020d.json' % v)).read_text().splitlines():
            action = json.loads(line)
            if 'add' in action:
                live[action['add']['path']] = action['add']
            if 'remove' in action:
                live.pop(action['remove']['path'], None)
    return live, start


def operation(version):
    return json.loads((LOG / ('%020d.json' % version)).read_text().splitlines()[0])['commitInfo']['operation']


def rows(t):
    return t.to_pyarrow_dataset().to_table().num_rows


# 1. A table with a history.
table = lakes.delta_orders(path=PATH)                                                       # versions 0 to 2
table.delete('order_id = 5')                                                                # 3
DeltaTable(PATH).update(updates={'status': "'SHIPPED'"}, predicate='order_id <= 10')        # 4
batch = pa.concat_tables([shop.with_day(shop.with_status(shop.orders(1, count=10), set(range(1, 11)), 'PACKED')), shop.with_day(shop.orders(4, count=5))])
(DeltaTable(PATH).merge(source=batch, predicate='t.order_id = s.order_id and t.ordered_day = s.ordered_day', source_alias='s', target_alias='t')
 .when_matched_update_all().when_not_matched_insert_all().execute())                        # 5
DeltaTable(PATH).create_checkpoint()                                                        # a checkpoint of version 5, no new version
write_deltalake(PATH, shop.with_day(shop.orders(1, first=900, count=5)), partition_by=['ordered_day'], mode='append')   # 6
write_deltalake(PATH, shop.with_day(shop.orders(5)), partition_by=['ordered_day'], mode='append')                       # 7
DeltaTable(PATH).optimize.compact()                                                         # 8
DeltaTable(PATH).delete("ordered_day = '2026-03-03'")                                       # 9
last = DeltaTable(PATH).version()
print('history: %d versions | %s' % (last + 1, ', '.join('%d %s' % (v, operation(v)) for v in range(last + 1))))
print('history: the checkpoint is at version %s' % ', '.join(str(int(p.name.split('.')[0])) for p in sorted(LOG.glob('*.checkpoint.parquet'))))

# 2. The files of every version, from the log, and from delta-rs.
differences = 0
for v in range(last + 1):
    live, start = replay(PATH, v)
    theirs = {u.split(PATH + '/')[-1] for u in DeltaTable(PATH, version=v).file_uris()}
    rows_by_stats = sum(json.loads(a['stats'])['numRecords'] for a in live.values())
    same = set(live) == theirs and rows_by_stats == rows(DeltaTable(PATH, version=v))
    differences += 0 if same else 1
    print('version %d | %s | %d live files | %d rows by the statistics | replay started at %s | %s' % (
        v, operation(v), len(live), rows_by_stats, 'the first commit' if start < 0 else 'the checkpoint of version %d' % start, 'same as delta-rs' if same else 'DIFFERENT from delta-rs'))
print('replay: %d versions compared, %d differences' % (last + 1, differences))

# 3. What the replay needs. A checkpoint file holds the live files, and the commits after it hold the rest.
cp = pq.read_table(LOG / ('%020d.checkpoint.parquet' % 5))
print('checkpoint: version 5 holds %d add actions, %d metaData, %d protocol' % tuple(len([x for x in cp.column(c).to_pylist() if x is not None]) for c in ('add', 'metaData', 'protocol')))
print('checkpoint: the log files 0 to 5 were %s' % ('still there' if all((LOG / ('%020d.json' % v)).exists() for v in range(6)) else 'deleted'))
