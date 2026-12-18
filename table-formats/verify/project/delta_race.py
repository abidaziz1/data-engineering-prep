"""Two writers on one Delta table: appends, deletes of different files and of the same file, an update, a delete that races with an append, a reader that holds an old version,
the files that a refused commit leaves behind, and a writer that tries again on a stale table object.

Starts from the table of delta_tour.py (three days, 150 orders). Each writer is a DeltaTable object that was loaded at the same moment.
The log is the only place where the writers meet: the commit file with the next number is written by one of them.
"""
import json
import pathlib

import pyarrow as pa
from deltalake import DeltaTable, write_deltalake

import lakes
import shop

PATH = 'lake/delta/orders'
ROOT = pathlib.Path(PATH)
LOG = ROOT / '_delta_log'
table = lakes.delta_orders(path=PATH)


def load():
    return DeltaTable(PATH)


def rows(t):
    return t.to_pyarrow_dataset().to_table().num_rows


def ids(t):
    return set(t.to_pyarrow_dataset().to_table().column('order_id').to_pylist())


def operation(version):
    return json.loads((LOG / ('%020d.json' % version)).read_text().splitlines()[0])['commitInfo']['operation']


def first_line(error):
    return '%s: %s' % (type(error).__name__, str(error).strip().split('\n')[0][:170])


def data_files():
    return sorted(str(p.relative_to(ROOT)) for p in ROOT.rglob('*.parquet') if '_delta_log' not in p.parts)


def accounting():
    """The data files on disk, sorted into the files of the current version, the files that an earlier commit added and a later commit removed, and the files that no commit ever listed."""
    ever = set()
    for f in LOG.glob('*.json'):
        for line in f.read_text().splitlines():
            action = json.loads(line)
            if 'add' in action:
                ever.add(action['add']['path'])
    live = {u.split(PATH + '/')[-1] for u in load().file_uris()}
    on_disk = set(data_files())
    return len(live), len((ever - live) & on_disk), len(on_disk - ever)


def say_files(label):
    live, removed, never = accounting()
    print('%s: data files on disk | %d in the current version, %d removed by a commit, %d listed by no commit' % (label, live, removed, never))


# 1. Two appends. Both writers loaded the table at version 2, and the first one commits first.
a, b = load(), load()
loaded = a.version()
write_deltalake(a, shop.with_day(shop.orders(4)), partition_by=['ordered_day'], mode='append')
write_deltalake(b, shop.with_day(shop.orders(5)), partition_by=['ordered_day'], mode='append')
after = load()
print('appends: both writers loaded version %d and appended 50 orders | the table is at version %d and has %d rows' % (loaded, after.version(), rows(after)))
print('appends: the log has the commits %s' % ', '.join('%d %s' % (v, operation(v)) for v in (3, 4)))

# 2. Two deletes. The writers want to remove different orders. First the orders are in different files, then in the same file.
for label, mine, theirs in [('different files', 5, 75), ('the same file', 6, 7)]:
    a, b = load(), load()
    a.delete('order_id = %d' % mine)
    try:
        b.delete('order_id = %d' % theirs)
        outcome = 'the second delete was accepted'
    except Exception as error:
        outcome = 'the second delete failed | %s' % first_line(error)
    after = load()
    print('deletes in %s: orders %d and %d | %s' % (label, mine, theirs, outcome))
    print('deletes in %s: order %d is %s and order %d is %s | the table has %d rows at version %d' % (
        label, mine, 'gone' if mine not in ids(after) else 'still there', theirs, 'gone' if theirs not in ids(after) else 'still there', rows(after), after.version()))
    say_files('deletes in %s' % label)

# 3. A delete that races with an append to the same day.
a, b = load(), load()
write_deltalake(a, shop.with_day(shop.orders(1, first=900, count=5)), partition_by=['ordered_day'], mode='append')
try:
    b.delete('order_id = 9')
    print('delete and append: the delete was accepted')
except Exception as error:
    print('delete and append: the delete failed | %s' % first_line(error))

# 4. Two updates of different orders in the same file.
a, b = load(), load()
a.update(updates={'status': "'SHIPPED'"}, predicate='order_id = 12')
try:
    b.update(updates={'status': "'REFUNDED'"}, predicate='order_id = 13')
    print('updates: the second update was accepted')
except Exception as error:
    print('updates: the second update failed | %s' % first_line(error))
say_files('updates')

# 5. The writer that failed starts again from the current version, and this time it commits.
b = load()
b.update(updates={'status': "'REFUNDED'"}, predicate='order_id = 13')
after = load()
print('retry: after a reload the update works | version %d | %s' % (after.version(), ', '.join('%d %s' % (v, operation(v)) for v in range(after.version() - 2, after.version() + 1))))

# 6. A reader that holds the table while a writer commits sees one version, never half of a commit.
reader = load()
before = rows(reader)
writer = load()
write_deltalake(writer, shop.with_day(shop.orders(6, count=20)), partition_by=['ordered_day'], mode='append')
print('reader: it read %d rows before the commit and %d rows after it | a new reader reads %d rows' % (before, rows(reader), rows(load())))

# 7. A refused commit leaves its files behind, as a writer that was killed would. Does vacuum delete them, as it deletes the files that a commit removed?
after = load()
would = after.vacuum(retention_hours=0, enforce_retention_duration=False, dry_run=True)
say_files('vacuum')
print('vacuum: a vacuum with a retention time of 0 hours would delete %d files' % len(would))
after.vacuum(retention_hours=0, enforce_retention_duration=False, dry_run=False)
after = load()
say_files('vacuum')
print('vacuum: the table still reads %d rows' % rows(after))

# 8. A refused writer that tries again on the same table object. Nothing has changed for that object, so every try meets the same conflict, and every try writes its files again.
a, b = load(), load()
a.update(updates={'status': "'SHIPPED'"}, predicate='order_id = 14')
never_before = accounting()[2]
tries = []
for attempt in range(3):
    try:
        b.update(updates={'status': "'REFUNDED'"}, predicate='order_id = 15')
        tries.append('accepted')
    except Exception as error:
        tries.append(first_line(error))
print('stale handle: %d tries on the same table object | %d failed with the same message | it is at version %d, the log is at version %d' % (
    len(tries), len([t for t in tries if t == tries[0] and t != 'accepted']), b.version(), load().version()))
print('stale handle: the refused tries left %d more files that no commit lists' % (accounting()[2] - never_before))
b = load()
b.update(updates={'status': "'REFUNDED'"}, predicate='order_id = 15')
print('stale handle: after a reload the update works | version %d' % load().version())
