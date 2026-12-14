"""The Brewline orders table in both formats, built the way iceberg_tour.py and delta_tour.py build it. The other programs start from these two functions."""
import atexit
import os
import pathlib
import shutil
import sys

from deltalake import DeltaTable, write_deltalake
from pyiceberg.catalog.sql import SqlCatalog
from pyiceberg.partitioning import PartitionField, PartitionSpec
from pyiceberg.schema import Schema
from pyiceberg.transforms import DayTransform
from pyiceberg.types import LongType, NestedField, StringType, TimestamptzType

import shop


def _leave():
    """With delta-rs 1.7 and pyarrow 26, a process that has read a Delta table with the pyarrow dataset can wait for ever when it exits: the thread pool of
    pyarrow has a worker that never ends. The programs print everything before this runs, so this ends the process by hand and keeps the exit code."""
    sys.stdout.flush()
    sys.stderr.flush()
    os._exit(1 if getattr(sys, 'last_exc', None) is not None else 0)


atexit.register(_leave)


def iceberg_orders(days=(1, 2, 3), folder='lake/iceberg'):
    """A fresh Iceberg table sales.orders in folder/warehouse, with a SQLite catalog in folder/catalog.db. One append for each day. Returns (catalog, table)."""
    root = pathlib.Path(folder).resolve()
    shutil.rmtree(root, ignore_errors=True)
    root.mkdir(parents=True)
    catalog = SqlCatalog('brewline', uri='sqlite:///%s/catalog.db' % root, warehouse='file://%s/warehouse' % root)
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
    for day in days:
        table.append(shop.orders(day))
    return catalog, catalog.load_table('sales.orders')


def delta_orders(days=(1, 2, 3), path='lake/delta/orders', **options):
    """A fresh Delta table at `path`, partitioned by ordered_day, with one append for each day. `options` go to the first write (for example a configuration)."""
    shutil.rmtree(path, ignore_errors=True)
    for k, day in enumerate(days):
        write_deltalake(path, shop.with_day(shop.orders(day)), partition_by=['ordered_day'], mode='append', **(options if k == 0 else {}))
    return DeltaTable(path)
