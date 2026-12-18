"""Adopting Parquet files that are already there, and moving a table.

Delta converts a folder in place: one commit lists the files that are in the folder. Iceberg registers the files in a table that lives somewhere else.
Neither of them rewrites a data file. A plain job that keeps writing into the old folder adds files that the converted table does not list, and that the Iceberg table
has to be told about. Somebody deletes the plain folder, and the Iceberg table loses its data. At the end, both tables move to a new folder, and only one of them still works.
"""
import hashlib
import json
import pathlib
import shutil

import pyarrow as pa
import pyarrow.parquet as pq
from deltalake import DeltaTable, Field, Schema, convert_to_deltalake
from pyiceberg.catalog.sql import SqlCatalog
from pyiceberg.expressions import EqualTo

import lakes
import shop

HERE = pathlib.Path.cwd().resolve()
shutil.rmtree('lake', ignore_errors=True)
PLAIN = pathlib.Path('lake/plain')
for day in (1, 2, 3):
    folder = PLAIN / ('day=2026-03-%02d' % day)
    folder.mkdir(parents=True)
    pq.write_table(shop.orders(day), folder / 'part-0.parquet')


def fingerprint(root):
    """The Parquet files below a folder with their size and a hash of their bytes. The log of a Delta table is left out."""
    return {str(p.relative_to(root)): (p.stat().st_size, hashlib.sha1(p.read_bytes()).hexdigest()) for p in sorted(pathlib.Path(root).rglob('*.parquet')) if '_delta_log' not in p.parts}


def rel(uri):
    return uri.replace('file://', '').replace(str(HERE) + '/', '')


before = fingerprint(PLAIN)
print('plain: %d files, %d bytes | no log, no metadata' % (len(before), sum(v[0] for v in before.values())))

# 1. Delta: convert the folder in place. The folder gets a log, and the files stay as they are.
shutil.copytree(PLAIN, 'lake/as_delta')
convert_to_deltalake('lake/as_delta', partition_by=Schema([Field('day', 'string')]), partition_strategy='hive')
d = DeltaTable('lake/as_delta')
operation = json.loads(next(pathlib.Path('lake/as_delta/_delta_log').glob('*.json')).read_text().splitlines()[0])['commitInfo']['operation']
print('delta: version %d | operation %s | %d live files | %d rows' % (d.version(), operation, len(d.file_uris()), d.to_pyarrow_dataset().to_table().num_rows))
print('delta: the Parquet files are %s' % ('byte for byte the same as before' if fingerprint('lake/as_delta') == before else 'changed'))
print('delta: the log has %d file' % len(list(pathlib.Path('lake/as_delta/_delta_log').glob('*.json'))))
added = [json.loads(l)['add']['path'] for l in next(pathlib.Path('lake/as_delta/_delta_log').glob('*.json')).read_text().splitlines() if 'add' in json.loads(l)]
print('delta: the add actions list %s paths' % ('relative' if not any(p.startswith(('/', 'file:')) for p in added) else 'full'))
stats = pa.table(d.get_add_actions(flatten=True))
print('delta: the add actions hold %s' % ('statistics from the footers' if 'min.order_id' in stats.column_names else 'no statistics'))
print('delta: order_id = 75 opens %d of %d files' % (len(d.file_uris(file_pruning_predicate='order_id = 75')), len(d.file_uris())))

# 2. Iceberg: register the same files in an empty table. The table keeps its own folder, and the files stay where they are.
catalog, table = lakes.iceberg_orders(days=())
table.add_files([str((PLAIN / ('day=2026-03-%02d' % day) / 'part-0.parquet').resolve()) for day in (1, 2, 3)])
table = catalog.load_table('sales.orders')
s = table.current_snapshot()
print('iceberg: %d snapshot | operation %s | added data files %s | %d rows' % (len(table.snapshots()), s.summary.operation.value, s.summary.additional_properties['added-data-files'], len(table.scan().to_arrow())))
print('iceberg: the table folder holds %d data files of its own' % len([p for p in pathlib.Path(table.location().replace('file://', '')).rglob('*.parquet')]))
print('iceberg: the plain files are %s' % ('byte for byte the same as before' if fingerprint(PLAIN) == before else 'changed'))
for f in sorted(table.inspect.files().to_pylist(), key=lambda f: f['file_path']):
    print('iceberg: the manifest lists %s | %d records' % (rel(f['file_path']), f['record_count']))
print('iceberg: the manifest lists %s paths' % ('full' if all(f['file_path'].startswith(('/', 'file:')) for f in table.inspect.files().to_pylist()) else 'relative'))
print('iceberg: order_id = 75 opens %d of %d files' % (len(list(table.scan(row_filter=EqualTo('order_id', 75)).plan_files())), len(table.inspect.files())))
ids = [f.metadata for f in pq.read_schema(PLAIN / 'day=2026-03-01/part-0.parquet')]
print('iceberg: the plain files hold %s | the table added a name mapping with %d entries' % ('no column ids' if all(m is None for m in ids) else 'column ids', len(json.loads(table.properties.get('schema.name-mapping.default', '[]')))))

# 3. A plain job keeps writing. Day 4 lands in the folder that was converted, and in the plain folder that the Iceberg table points to.
day4 = shop.orders(4)
for folder in ('lake/as_delta', str(PLAIN)):
    (pathlib.Path(folder) / 'day=2026-03-04').mkdir()
    pq.write_table(day4, pathlib.Path(folder) / 'day=2026-03-04' / 'part-0.parquet')
d = DeltaTable('lake/as_delta')
print('stray: the converted folder holds %d Parquet files and the log lists %d | the Delta table reads %d rows' % (len(list(pathlib.Path('lake/as_delta').rglob('*.parquet'))), len(d.file_uris()), d.to_pyarrow_dataset().to_table().num_rows))
print('stray: the plain folder holds %d Parquet files and the Iceberg table lists %d | the Iceberg table reads %d rows' % (len(list(PLAIN.rglob('*.parquet'))), len(table.inspect.files()), len(table.scan().to_arrow())))
table.add_files([str((PLAIN / 'day=2026-03-04' / 'part-0.parquet').resolve())])
table = catalog.load_table('sales.orders')
print('stray: add_files for the new file | %d snapshots | the table lists %d files | %d rows' % (len(table.snapshots()), len(table.inspect.files()), len(table.scan().to_arrow())))

# 4. Somebody deletes the plain folder, because it looks like an old copy. The Iceberg table lists the files in it.
shutil.rmtree(PLAIN)
try:
    print('delete: the Iceberg table still reads %d rows' % len(catalog.load_table('sales.orders').scan().to_arrow()))
except Exception as error:
    print('delete: the Iceberg table does not read | %s: a data file in %s is gone' % (type(error).__name__, rel(str(error).split("'")[1]).split('/day=')[0]))

# 5. Move both tables to a new folder. The Delta table lists its files relative to its folder. The Iceberg metadata lists absolute locations.
catalog, table = lakes.iceberg_orders()
d = lakes.delta_orders()
shutil.move('lake/delta', 'lake/moved_delta')
shutil.move('lake/iceberg', 'lake/moved_iceberg')
moved = DeltaTable('lake/moved_delta/orders')
print('move: the Delta table reads %d rows from its new folder' % moved.to_pyarrow_dataset().to_table().num_rows)
new_catalog = SqlCatalog('brewline', uri='sqlite:///%s/lake/moved_iceberg/catalog.db' % HERE, warehouse='file://%s/lake/moved_iceberg/warehouse' % HERE)
try:
    new_table = new_catalog.load_table('sales.orders')
    print('move: the Iceberg table loaded and reads %d rows' % len(new_table.scan().to_arrow()))
except Exception as error:
    print('move: the Iceberg table does not load | %s: %s' % (type(error).__name__, rel(str(error).split('\n')[0]).split(' Detail')[0]))
row = new_catalog.engine.connect().exec_driver_sql('select metadata_location from iceberg_tables').fetchone()
print('move: the catalog still points to %s' % rel(row[0]).split('/metadata/')[0])

# 6. Edit the catalog row so that it names the new folder. The metadata file loads from there, and every path inside it is still the old one.
connection = new_catalog.engine.connect()
connection.exec_driver_sql('update iceberg_tables set metadata_location = replace(metadata_location, ?, ?)', ('%s/lake/iceberg/' % HERE, '%s/lake/moved_iceberg/' % HERE))
connection.commit()
edited = new_catalog.load_table('sales.orders')
print('edit: the catalog row now names the new folder | the table loads')
try:
    print('edit: the table reads %d rows' % len(edited.scan().to_arrow()))
except Exception as error:
    print('edit: the read fails | %s: a file in %s is gone' % (type(error).__name__, rel(str(error).split("'")[1]).split('/warehouse')[0]))
