"""A folder of Parquet files is not a table. Four things go wrong, and each one is measured with a reader.

The reader is DuckDB, reading every Parquet file under lake/orders_plain. That is what a dashboard query on a plain folder does.
"""
import io
import pathlib
import shutil

import duckdb
import pyarrow.parquet as pq

import shop

shutil.rmtree('lake', ignore_errors=True)
FOLDER = pathlib.Path('lake/orders_plain')
con = duckdb.connect()


def day_dir(day):
    path = FOLDER / ('day=2026-03-%02d' % day)
    path.mkdir(parents=True, exist_ok=True)
    return path


def count(day=None):
    where = '' if day is None else " where ordered_at::date = date '2026-03-%02d'" % day
    return con.execute("select count(*) from read_parquet('%s/*/*.parquet')%s" % (FOLDER, where)).fetchone()[0]


# 1. A job writes three files, and a dashboard asks after each one.
print('1. half a write')
for day in (1, 2, 3):
    pq.write_table(shop.orders(day), day_dir(day) / 'part-0.parquet')
    print('half: after file %d the reader counts %d rows' % (day, count()))
print('half: the job is done at %d rows, and no reader could tell which of those counts was the finished one' % count())

# 2. Order 5 was entered twice, so day 1 has to be written again.
print('2. fixing one row')
fixed = shop.with_status(shop.orders(1), {5}, 'REFUNDED')
buf = io.BytesIO()
pq.write_table(fixed, buf)
data = buf.getvalue()
target = day_dir(1) / 'part-0.parquet'
with open(target, 'wb') as f:                                  # rewrite the file in place
    f.write(data[:len(data) // 2])
    f.flush()
    try:
        count()
    except duckdb.Error as e:
        print('rewrite in place: a reader that arrives halfway fails: %s' % str(e).split('\n')[0])
    f.write(data[len(data) // 2:])
print('rewrite in place: after the write the reader counts %d rows for day 1' % count(1))
new = day_dir(1) / 'part-1.parquet'                            # the careful way: write beside the old file, then delete the old one
pq.write_table(fixed, new)
print('rewrite beside: between the new file and the delete the reader counts %d rows for day 1, and the day has %d' % (count(1), shop.PER_DAY))
target.unlink()
print('rewrite beside: after the delete the reader counts %d rows for day 1, and the old version of the day is gone' % count(1))

# 3. A new job writes day 4 with a column renamed.
print('3. a renamed column')
renamed = shop.orders(4).rename_columns(['order_id', 'customer_id', 'store_id', 'ordered_at', 'status', 'amount_cents'])
pq.write_table(renamed, day_dir(4) / 'part-0.parquet')
total = sum(sum(shop.orders(d).column('total_cents').to_pylist()) for d in (1, 2, 3, 4))
try:
    con.execute("select sum(total_cents) from read_parquet('%s/*/*.parquet')" % FOLDER).fetchone()
except duckdb.Error as e:
    print('rename: a plain read fails: %s' % str(e).split('\n')[0])
seen = con.execute("select sum(total_cents) from read_parquet('%s/*/*.parquet', union_by_name = true)" % FOLDER).fetchone()[0]
print('rename: with union_by_name the sum of total_cents is %d, the real total is %d, and no error was raised' % (seen, total))

# 4. Two jobs write day 5 at the same time, into the same file name.
print('4. two writers')
pq.write_table(shop.orders(5, count=25), day_dir(5) / 'part-0.parquet')
pq.write_table(shop.orders(5, first=226, count=25), day_dir(5) / 'part-0.parquet')
print('writers: two jobs wrote 25 rows each, the folder holds %d rows for day 5, and neither job saw an error' % count(5))
