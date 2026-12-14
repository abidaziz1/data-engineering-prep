"""Changing the table itself in Iceberg: add, rename and drop a column, then change how new data is partitioned.

Starts from the table of iceberg_tour.py (three days, 150 orders).
"""
import pyarrow as pa
import pyarrow.parquet as pq
from pyiceberg.expressions import EqualTo
from pyiceberg.transforms import BucketTransform
from pyiceberg.types import StringType

import lakes
import shop

catalog, table = lakes.iceberg_orders()
LOCATION = table.location()


def reload():
    return catalog.load_table('sales.orders')


def rel(uri):
    return uri.replace(LOCATION + '/', '')


def columns(t):
    return ', '.join('%d %s' % (f.field_id, f.name) for f in t.schema().fields)


def day_rows(day, **extra):
    """The orders of one day, with the column names of the current table, and the extra columns that the table has gained."""
    t = shop.orders(day)
    if 'amount_cents' in extra:
        t = t.rename_columns(['order_id', 'customer_id', 'store_id', 'ordered_at', 'status', 'amount_cents'])
    for name, values in extra.items():
        if name != 'amount_cents':
            t = t.append_column(name, pa.array(values, pa.string()))
    return t


def data_files(t):
    return sorted((rel(r['file_path']), r['spec_id'], r['record_count']) for r in t.inspect.files().to_pylist())


def column_in_file(t, day, field_id):
    """What the data file of one day says about a column: the name that the file gives the field id. The id is stored in the Parquet schema of the file."""
    path = sorted(r['file_path'] for r in t.inspect.files().to_pylist() if 'ordered_day=2026-03-0%d/' % day in r['file_path'])[0]
    for f in pq.read_schema(path.replace('file://', '')):
        if (f.metadata or {}).get(b'PARQUET:field_id') == str(field_id).encode():
            return f.name


print('start: schema %d | columns %s' % (table.schema().schema_id, columns(table)))
before = data_files(table)

# 1. A new column is metadata only. The old files are not touched, and they read as null.
with table.update_schema() as change:
    change.add_column('channel', StringType())
table = reload()
all_rows = table.scan().to_arrow()
print('add column: schema %d | columns %s' % (table.schema().schema_id, columns(table)))
print('add column: %d rows read, channel is null in %d of them, and the data files are %s' % (
    all_rows.num_rows, all_rows.column('channel').null_count, 'the same %d files' % len(before) if data_files(table) == before else 'changed'))

# 2. A rename is metadata only too, because a file knows a column by its id and not by its name.
with table.update_schema() as change:
    change.rename_column('total_cents', 'amount_cents')
table = reload()
print('rename: columns %s' % columns(table))
print('rename: the sum of amount_cents over the old files is %d, and the data files are %s' % (
    sum(table.scan().to_arrow().column('amount_cents').to_pylist()), 'the same files' if data_files(table) == before else 'changed'))
print('rename: the file of day 1 still calls field id 6 %s, and the table schema calls it %s' % (column_in_file(table, 1, 6), table.schema().find_column_name(6)))

# 3. Day 4 arrives with the new names and values for the new column.
table.append(day_rows(4, amount_cents=True, channel=['app' if i % 2 else 'counter' for i in range(shop.PER_DAY)]))
table = reload()
all_rows = table.scan().to_arrow()
print('append: %d rows | channel is null in %d and filled in %d' % (all_rows.num_rows, all_rows.column('channel').null_count, all_rows.num_rows - all_rows.column('channel').null_count))
print('append: the file of day 4 calls field id 6 %s' % column_in_file(table, 4, 6))

# 4. A column that is dropped and added again is a new column: ids are never used twice.
with table.update_schema() as change:
    change.delete_column('channel')
table = reload()
with table.update_schema() as change:
    change.add_column('channel', StringType())
table = reload()
all_rows = table.scan().to_arrow()
print('drop and add: columns %s' % columns(table))
print('drop and add: channel is filled in %d of %d rows, so the old values are not back' % (all_rows.num_rows - all_rows.column('channel').null_count, all_rows.num_rows))

# 5. The partitioning can change too. Old files keep the layout that they were written with.
with table.update_spec() as change:
    change.add_field('store_id', BucketTransform(4), 'store_bucket')
table = reload()
for spec in table.specs().values():
    print('spec: %d | %s' % (spec.spec_id, ', '.join('%s(%s)' % (f.transform, table.schema().find_column_name(f.source_id)) for f in spec.fields)))
for day in (5, 6):
    table.append(day_rows(day, amount_cents=True, channel=['app'] * shop.PER_DAY))
table = reload()
files = data_files(table)
for spec_id in (0, 1):
    mine = [f for f in files if f[1] == spec_id]
    print('layout: spec %d | %d files | %d rows | for example %s' % (spec_id, len(mine), sum(f[2] for f in mine), mine[0][0]))

# 6. One query is planned over both layouts.
for label, expr in [('store_id = 3', EqualTo('store_id', 3)), ('customer_id = 7', EqualTo('customer_id', 7))]:
    planned = [t.file for t in table.scan(row_filter=expr).plan_files()]
    print('plan: %s | %d of %d files | spec 0: %d of %d, spec 1: %d of %d' % (
        label, len(planned), len(files), len([f for f in planned if f.spec_id == 0]), len([f for f in files if f[1] == 0]), len([f for f in planned if f.spec_id == 1]), len([f for f in files if f[1] == 1])))
