"""Brewline orders for the table format course. They are made up by fixed rules and use no random numbers, so every run writes the same rows.

Seven days from 2026-03-01 (UTC), 50 orders a day, order ids 1 to 350, 12 stores and 25 customers.
"""
import datetime

import pyarrow as pa

DAY1 = datetime.datetime(2026, 3, 1, tzinfo=datetime.timezone.utc)
PER_DAY = 50
STORES = 12
CUSTOMERS = 25

SCHEMA = pa.schema([
    pa.field('order_id', pa.int64(), nullable=False),
    pa.field('customer_id', pa.int64()),
    pa.field('store_id', pa.int64()),
    pa.field('ordered_at', pa.timestamp('us', tz='UTC')),
    pa.field('status', pa.string()),
    pa.field('total_cents', pa.int64()),
])


def orders(day, first=None, count=PER_DAY):
    """The orders of one day (1 to 7). The ids of day d start at (d - 1) * 50 + 1, unless `first` says where to start."""
    first = (day - 1) * PER_DAY + 1 if first is None else first
    ids = list(range(first, first + count))
    start = DAY1 + datetime.timedelta(days=day - 1)
    return pa.table({
        'order_id': ids,
        'customer_id': [1 + (i * 13) % CUSTOMERS for i in ids],
        'store_id': [1 + (i * 7) % STORES for i in ids],
        'ordered_at': [start + datetime.timedelta(minutes=(i * 7) % 1440) for i in ids],
        'status': ['PLACED'] * len(ids),
        'total_cents': [900 + (i % 5) * 350 for i in ids],
    }, schema=SCHEMA)


def with_day(table):
    """The same rows with a date column, ordered_day. Delta partitions by a real column, so the writer has to add it."""
    days = [t.date() for t in table.column('ordered_at').to_pylist()]
    return table.append_column('ordered_day', pa.array(days, pa.date32()))


def with_status(table, ids, status):
    """The same rows, with a new status for the orders in `ids`."""
    rows = table.to_pylist()
    for row in rows:
        if row['order_id'] in ids:
            row['status'] = status
    return pa.Table.from_pylist(rows, schema=table.schema)
