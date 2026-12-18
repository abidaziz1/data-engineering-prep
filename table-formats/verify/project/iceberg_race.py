"""Two writers on one Iceberg table: appends that retry, deletes of the same file, schema changes from a stale table, a retry on a stale table object, a reader that holds an old snapshot, and a writer that dies before its commit.

Starts from the table of iceberg_tour.py (three days, 150 orders). Each writer is a Table object that was loaded at the same moment.
The catalog is the only place where the writers meet: the swap of the pointer succeeds for one of them.
"""
import logging
import pathlib

from pyiceberg.expressions import EqualTo
from pyiceberg.types import StringType

import lakes
import shop

catalog, table = lakes.iceberg_orders()
LOCATION = table.location()
ROOT = pathlib.Path(LOCATION.replace('file://', ''))


def rel(uri):
    return uri.replace(LOCATION + '/', '')


def load():
    return catalog.load_table('sales.orders')


def rows(t):
    return len(t.scan().to_arrow())


def ids(t):
    return set(t.scan().to_arrow().column('order_id').to_pylist())


class Retries(logging.Handler):
    """Counts the lines that PyIceberg logs when it retries a commit."""

    def __init__(self):
        super().__init__(logging.WARNING)
        self.count = 0

    def emit(self, record):
        if 'retrying' in record.getMessage():
            self.count += 1


retries = Retries()
logging.getLogger('pyiceberg.table').addHandler(retries)
logging.getLogger('pyiceberg.table').propagate = False

# The catalog answers every commit. This wrapper says what it answered.
attempts = []
real_commit = catalog.commit_table


def watched_commit(tbl, requirements, updates):
    try:
        out = real_commit(tbl, requirements, updates)
        attempts.append('accepted')
        return out
    except Exception as error:
        attempts.append('refused: ' + str(error).split('\n')[0])
        raise


catalog.commit_table = watched_commit


def attempts_since(n):
    return attempts[n:]


def kind(p):
    """What a file of the table folder is, from its name."""
    if p.suffix == '.parquet':
        return 'data file'
    return 'manifest list' if p.name.startswith('snap-') else 'manifest'


def say_files(paths):
    """A list of file names as text: how many files of each kind."""
    names = [pathlib.Path(x) for x in paths]
    found = [(k, len([x for x in names if kind(x) == k])) for k in ('data file', 'manifest', 'manifest list')]
    return ', '.join('%d %s%s' % (n, k, '' if n == 1 else 's') for k, n in found if n) or 'none'


def unlisted(t):
    """The files of the table folder (without the metadata files) that no snapshot of the table lists."""
    listed = set()
    for s in t.snapshots():
        listed.add(rel(s.manifest_list))
        for m in s.manifests(t.io):
            listed.add(rel(m.manifest_path))
            for e in m.fetch_manifest_entry(t.io):
                listed.add(rel(e.data_file.file_path))
    return sorted(str(p.relative_to(ROOT)) for p in ROOT.rglob('*') if p.is_file() and not p.name.endswith('.metadata.json') and str(p.relative_to(ROOT)) not in listed)


# 1. Two appends. Both writers loaded the table at the same moment, and the first one commits first.
a, b = load(), load()
a.append(shop.orders(4))
mark = len(attempts)
b.append(shop.orders(5))
after = load()
print('appends: both writers appended 50 orders | the table has %d rows and %d snapshots' % (rows(after), len(after.snapshots())))
print('appends: the second writer was refused %d time and retried %d time | %s' % (len([x for x in attempts_since(mark) if x.startswith('refused')]), retries.count, ' | then '.join(attempts_since(mark))))
print('appends: the snapshots have the sequence numbers %s, and the last two list %s data files' % (
    ', '.join(str(s.sequence_number) for s in after.snapshots()), ' and '.join(s.summary.additional_properties['total-data-files'] for s in after.snapshots()[-2:])))
print('appends: files that no snapshot lists | %s' % say_files(unlisted(after)))

# 2. Two deletes. The writers want to remove different orders. First the orders are in different files, then in the same file.
for label, mine, theirs in [('different files', 5, 75), ('the same file', 6, 7)]:
    a, b = load(), load()
    a.delete(EqualTo('order_id', mine))
    mark = len(attempts)
    retries.count = 0
    try:
        b.delete(EqualTo('order_id', theirs))
        outcome = 'the second delete was accepted after %d retry' % retries.count
    except Exception as error:
        outcome = 'the second delete failed after %d retry | %s: %s' % (retries.count, type(error).__name__, str(error).split('\n')[0][:150])
    after = load()
    print('deletes in %s: orders %d and %d | %s' % (label, mine, theirs, outcome))
    print('deletes in %s: order %d is %s and order %d is %s | the table has %d rows' % (
        label, mine, 'gone' if mine not in ids(after) else 'still there', theirs, 'gone' if theirs not in ids(after) else 'still there', rows(after)))
    print('deletes in %s: the catalog answered the second writer | %s' % (label, ' | then '.join(attempts_since(mark))))
    print('deletes in %s: files that no snapshot lists | %s' % (label, say_files(unlisted(after))))

# 3. Two writers change the schema. Nothing can be merged here, because the second one built on a schema that no longer is the current one.
a, b = load(), load()
with a.update_schema() as change:
    change.add_column('channel', StringType())
try:
    with b.update_schema() as change:
        change.add_column('region', StringType())
    print('schema: the second change was accepted')
except Exception as error:
    message = str(error).split('\n')[0]
    print('schema: the second change failed | %s: %s' % (type(error).__name__, message))
    same = 0
    for attempt in range(3):
        try:
            with b.update_schema() as change:
                change.add_column('region', StringType())
        except Exception as again:
            same += str(again).split('\n')[0] == message
    print('schema: three more tries on the same table object | %d failed with the same message | the object still thinks the schema id is %d, the catalog says %d' % (
        same, b.metadata.current_schema_id, load().metadata.current_schema_id))
b = load()
with b.update_schema() as change:
    change.add_column('region', StringType())
print('schema: after a reload the same change works | the columns are %s' % ', '.join(f.name for f in load().schema().fields))

# 4. A reader that holds the table while a writer commits sees one state, never half of a commit.
reader = load()
before = rows(reader)
writer = load()
writer.append(shop.orders(6, count=20))
print('reader: it read %d rows before the commit and %d rows after it | a new reader reads %d rows' % (before, rows(reader), rows(load())))

# 5. A writer dies after it has written its files and before the catalog swaps the pointer.
def data_folder_files():
    return sorted(p for p in ROOT.rglob('*') if p.is_file() and not p.name.endswith('.metadata.json'))


good = load()
files_before = data_folder_files()
print('crash: before it the table reads %d rows | files that no snapshot lists | %s' % (rows(good), say_files(unlisted(good))))


def dies(*args, **kwargs):
    raise RuntimeError('the writer was killed before the commit')


catalog.commit_table = dies
try:
    good.append(shop.orders(7, count=30))
except RuntimeError as error:
    print('crash: %s' % error)
catalog.commit_table = watched_commit
left = [p for p in data_folder_files() if p not in files_before]
table = load()
print('crash: the table reads %d rows, as before | the writer left %s on disk' % (rows(table), say_files(left)))
print('crash: files that no snapshot lists now | %s' % say_files(unlisted(table)))
