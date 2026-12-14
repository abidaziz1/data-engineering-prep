"""The Delta table of Brewline orders: create it, load three days, then read the log that makes the files a table.

Everything is written to lake/delta/orders. The names of the data files hold random ids, so the recording of this program replaces each id with a short label.
Needs deltalake (delta-rs) and pyarrow.
"""
import datetime
import json
import pathlib
import shutil

from deltalake import DeltaTable, write_deltalake

import shop

shutil.rmtree('lake', ignore_errors=True)
PATH = 'lake/delta/orders'

# 1. The first write creates the table. The partition column is a real column, so the writer adds it.
for day in (1, 2, 3):
    write_deltalake(PATH, shop.with_day(shop.orders(day)), partition_by=['ordered_day'], mode='append')
table = DeltaTable(PATH)
ROOT = pathlib.Path(PATH)

# 2. What is on disk.
data = sorted(p for p in ROOT.rglob('*.parquet'))
log = sorted((ROOT / '_delta_log').glob('*.json'))
print('disk: %d data files in %d folders' % (len(data), len({p.parent for p in data})))
print('disk: %d log files, one for each commit, numbered from 0' % len(log))
print('disk: the data files hold %d bytes' % sum(p.stat().st_size for p in data))

# 3. The log, one commit at a time.
for f in log:
    actions = [json.loads(line) for line in f.read_text().splitlines()]
    kinds = [next(iter(a)) for a in actions]
    info = actions[0]['commitInfo']
    print('commit: %s | %s | %s | %d rows added' % (f.name, info['operation'], ', '.join(kinds), info['operationMetrics']['num_added_rows']))

# 4. The first commit also holds the protocol and the schema.
first = [json.loads(line) for line in log[0].read_text().splitlines()]
protocol = [a['protocol'] for a in first if 'protocol' in a][0]
meta = [a['metaData'] for a in first if 'metaData' in a][0]
print('protocol: readers need version %d, writers need version %d' % (protocol['minReaderVersion'], protocol['minWriterVersion']))
for f in json.loads(meta['schemaString'])['fields']:
    print('column: %s | %s | %s' % (f['name'], f['type'], 'nullable' if f['nullable'] else 'required'))
print('partition columns: %s' % ', '.join(meta['partitionColumns']))

# 5. Reading is replaying: the live files are the files that were added and not removed.
live = {}
for f in log:
    for line in f.read_text().splitlines():
        a = json.loads(line)
        if 'add' in a:
            live[a['add']['path']] = a['add']
        if 'remove' in a:
            live.pop(a['remove']['path'], None)
print('replay: %d log files give %d live files and %d rows' % (len(log), len(live), sum(json.loads(a['stats'])['numRecords'] for a in live.values())))
print('replay: delta-rs lists %d files at version %d' % (len(table.file_uris()), table.version()))
for path, a in sorted(live.items()):
    stats = json.loads(a['stats'])
    lo, hi = stats['minValues'], stats['maxValues']
    stamp = lambda t: datetime.datetime.fromisoformat(t.replace('Z', '+00:00')).strftime('%Y-%m-%d %H:%M')
    print('file: %s | %d records | %d bytes | order_id from %d to %d | customer_id from %d to %d | store_id from %d to %d | ordered_at from %s to %s' % (
        path, stats['numRecords'], a['size'], lo['order_id'], hi['order_id'], lo['customer_id'], hi['customer_id'], lo['store_id'], hi['store_id'], stamp(lo['ordered_at']), stamp(hi['ordered_at'])))

# 6. A query is planned from the log, before any data file is opened. The log holds the partition value and the smallest and largest value of each column.
for label, predicate in [('ordered_at on 2026-03-02', "ordered_at >= '2026-03-02T00:00:00Z' and ordered_at < '2026-03-03T00:00:00Z'"),
                         ('ordered_day = 2026-03-02', "ordered_day = '2026-03-02'"), ('order_id = 75', 'order_id = 75'), ('customer_id = 7', 'customer_id = 7')]:
    print('plan: %s | %d of %d files' % (label, len(table.file_uris(file_pruning_predicate=predicate)), len(live)))
