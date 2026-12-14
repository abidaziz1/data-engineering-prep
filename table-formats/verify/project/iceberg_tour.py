"""The Iceberg table of Brewline orders: create it, load three days, then follow the pointers from the catalog down to the data files.

Everything is written to lake/iceberg. The names of the files hold random ids, so the recording of this program replaces each id with a short label.
Needs pyiceberg, pyiceberg-core, pyarrow and fastavro.
"""
import datetime
import pathlib
import shutil
import sqlite3
import json

import fastavro
from pyiceberg.catalog.sql import SqlCatalog
from pyiceberg.expressions import And, EqualTo, GreaterThanOrEqual, LessThan
from pyiceberg.partitioning import PartitionField, PartitionSpec
from pyiceberg.schema import Schema
from pyiceberg.transforms import DayTransform
from pyiceberg.types import LongType, NestedField, StringType, TimestamptzType

import shop

shutil.rmtree('lake', ignore_errors=True)
LAKE = pathlib.Path('lake/iceberg').resolve()
LAKE.mkdir(parents=True)

# 1. A catalog that keeps one row for each table, and a table that is partitioned by the day of ordered_at.
catalog = SqlCatalog('brewline', uri='sqlite:///%s/catalog.db' % LAKE, warehouse='file://%s/warehouse' % LAKE)
catalog.create_namespace('sales')
schema = Schema(
    NestedField(1, 'order_id', LongType(), required=True),
    NestedField(2, 'customer_id', LongType()),
    NestedField(3, 'store_id', LongType()),
    NestedField(4, 'ordered_at', TimestamptzType()),
    NestedField(5, 'status', StringType()),
    NestedField(6, 'total_cents', LongType()),
)
spec = PartitionSpec(PartitionField(source_id=4, field_id=1000, transform=DayTransform(), name='ordered_day'))
table = catalog.create_table('sales.orders', schema=schema, partition_spec=spec)
for day in (1, 2, 3):
    table.append(shop.orders(day))
table = catalog.load_table('sales.orders')

LOCATION = table.location()
ROOT = pathlib.Path(LOCATION.replace('file://', ''))


def rel(uri):
    return uri.replace(LOCATION + '/', '')


def day(days):
    return datetime.date(1970, 1, 1) + datetime.timedelta(days=days)


def micros(b):
    return datetime.datetime(1970, 1, 1, tzinfo=datetime.timezone.utc) + datetime.timedelta(microseconds=int.from_bytes(b, 'little', signed=True))


# 2. What is on disk.
files = [p for p in ROOT.rglob('*') if p.is_file()]
kinds = {
    'data files': [p for p in files if p.suffix == '.parquet'],
    'metadata files': [p for p in files if p.name.endswith('.metadata.json')],
    'manifest lists': [p for p in files if p.name.startswith('snap-')],
    'manifests': [p for p in files if p.name.endswith('-m0.avro')],
}
for kind, found in kinds.items():
    print('disk: %d %s' % (len(found), kind))
print('disk: the data files hold %d bytes' % sum(p.stat().st_size for p in kinds['data files']))

# 3. The catalog holds one pointer for the table.
row = sqlite3.connect(LAKE / 'catalog.db').execute('select table_namespace, table_name, metadata_location, previous_metadata_location from iceberg_tables').fetchone()
print('catalog: %s.%s points to %s' % (row[0], row[1], rel(row[2])))
print('catalog: the pointer was %s before the last commit' % rel(row[3]))

# 4. The metadata file that the pointer names.
meta = json.load(open(row[2].replace('file://', '')))
print('metadata: format version %d, %d columns, current snapshot is the one with sequence number %d' % (meta['format-version'], len(meta['schemas'][-1]['fields']), meta['last-sequence-number']))
names = {f['id']: f['name'] for f in meta['schemas'][-1]['fields']}
for f in meta['schemas'][-1]['fields']:
    print('column: id %d | %s | %s | %s' % (f['id'], f['name'], f['type'], 'required' if f['required'] else 'optional'))
for p in meta['partition-specs']:
    print('spec: %d | %s' % (p['spec-id'], ', '.join('%s(%s) as %s' % (f['transform'], names[f['source-id']], f['name']) for f in p['fields'])))
for s in sorted(meta['snapshots'], key=lambda s: s['sequence-number']):
    m = s['summary']
    print('snapshot: sequence %d | %s | +%s files | +%s records | %s records in total | %s' % (s['sequence-number'], m['operation'], m['added-data-files'], m['added-records'], m['total-records'], rel(s['manifest-list'])))
current = [s for s in meta['snapshots'] if s['snapshot-id'] == meta['current-snapshot-id']][0]
print('metadata: the table is at snapshot %s, branch main' % meta['refs']['main']['snapshot-id'])

# 5. The manifest list of the current snapshot names its manifests.
manifests = list(fastavro.reader(open(current['manifest-list'].replace('file://', ''), 'rb')))
print('manifest list: %s names %d manifests' % (rel(current['manifest-list']), len(manifests)))
for m in manifests:
    lo, hi = day(int.from_bytes(m['partitions'][0]['lower_bound'], 'little')), day(int.from_bytes(m['partitions'][0]['upper_bound'], 'little'))
    print('manifest: %s | added in snapshot %s | %d file | %d rows | days %s to %s' % (rel(m['manifest_path']), m['added_snapshot_id'], m['added_files_count'], m['added_rows_count'], lo, hi))

# 6. One manifest lists data files with their statistics.
entries = list(fastavro.reader(open(manifests[0]['manifest_path'].replace('file://', ''), 'rb')))
for e in entries:
    d = e['data_file']
    lower = {x['key']: x['value'] for x in d['lower_bounds']}
    upper = {x['key']: x['value'] for x in d['upper_bounds']}
    print('entry: status %d (1 means added) | %s | %d records | %d bytes' % (e['status'], rel(d['file_path']), d['record_count'], d['file_size_in_bytes']))
    print('entry: partition %s' % d['partition']['ordered_day'])
    print('entry: order_id from %d to %d' % (int.from_bytes(lower[1], 'little', signed=True), int.from_bytes(upper[1], 'little', signed=True)))
    print('entry: ordered_at from %s to %s' % (micros(lower[4]).strftime('%Y-%m-%d %H:%M'), micros(upper[4]).strftime('%Y-%m-%d %H:%M')))

# 6b. Every data file has its own bounds. The query planner compares a filter with them.
bounds = []
for m in manifests:
    for e in fastavro.reader(open(m['manifest_path'].replace('file://', ''), 'rb')):
        d = e['data_file']
        lower = {x['key']: x['value'] for x in d['lower_bounds']}
        upper = {x['key']: x['value'] for x in d['upper_bounds']}
        number = lambda b, k: int.from_bytes(b[k], 'little', signed=True)
        bounds.append((str(d['partition']['ordered_day']), number(lower, 1), number(upper, 1), number(lower, 2), number(upper, 2), number(lower, 3), number(upper, 3),
                       micros(lower[4]).strftime('%Y-%m-%d %H:%M'), micros(upper[4]).strftime('%Y-%m-%d %H:%M')))
for b in sorted(bounds):
    print('bounds: %s | order_id %d to %d | customer_id %d to %d | store_id %d to %d | ordered_at %s to %s' % b)

# 7. A query is planned from this metadata, before any data file is opened.
day2 = And(GreaterThanOrEqual('ordered_at', '2026-03-02T00:00:00+00:00'), LessThan('ordered_at', '2026-03-03T00:00:00+00:00'))
for label, expr in [('ordered_at on 2026-03-02', day2), ('order_id = 75', EqualTo('order_id', 75)), ('customer_id = 7', EqualTo('customer_id', 7))]:
    planned = sorted(rel(t.file.file_path) for t in table.scan(row_filter=expr).plan_files())
    print('plan: %s | %d of %d files' % (label, len(planned), len(kinds['data files'])))
