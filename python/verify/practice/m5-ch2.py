# ---- tests
import os
import pathlib
import re
import tempfile

orders = [
    ('O-1', '2026-03-14 08:15:00', 12.5), ('O-2', '2026-03-14 09:02:00', 4.75), ('O-3', '2026-03-15 00:03:00', 8.2),
    ('O-4', '2026-03-15 10:41:00', 19.9), ('O-5', '2026-03-14 23:58:00', 31.0),
]


def files(root):
    """{file: the order ids in it, from top to bottom}"""
    root = pathlib.Path(root)
    return {str(p.relative_to(root)): re.findall(r'O-\d+', p.read_text()) for p in sorted(root.rglob('*.csv'))}


def counts(value):
    return {str(day).removeprefix('dt='): n for day, n in sorted(value.items())} if isinstance(value, dict) else value


def once():
    root = tempfile.mkdtemp(dir=home)
    said = counts(you.write_partitions(orders, root))
    return said, files(root)


both = {'dt=2026-03-14/part-0000.csv': ['O-1', 'O-2', 'O-5'], 'dt=2026-03-15/part-0000.csv': ['O-3', 'O-4']}
case('the five orders of this page', 'write_partitions(orders, root)', once, ({'2026-03-14': 3, '2026-03-15': 2}, both), page=True, data={'orders': orders},
     why='One folder for each day, one file in it, and the number of rows of each day as the result.')


def twice(second):
    root = tempfile.mkdtemp(dir=home)
    you.write_partitions(orders, root)
    before = {p: p.read_bytes() for p in pathlib.Path(root).rglob('*.csv')}
    you.write_partitions(second, root)
    after = {p: p.read_bytes() for p in pathlib.Path(root).rglob('*.csv')}
    return files(root), 'the same bytes' if before == after else 'other bytes'


case('the job runs twice', 'write_partitions(orders, root)  # two times', lambda: twice(orders), (both, 'the same bytes'), page=True, why='The second run replaces the files. It does not add to them.')
case('the second run gets the same orders in another order', 'write_partitions(orders[::-1], root)', lambda: twice(orders[::-1]), (both, 'the same bytes'),
     why='A database may give the rows in another order next time. Sort the rows of a day before you write them, and the file stays the same.')


class Broken:
    """A total that cannot be written, like a disk that is full."""

    def __str__(self):
        raise OSError('no space left on device')

    __repr__ = __str__
    __format__ = lambda self, spec: str(self)


def halfway():
    root = tempfile.mkdtemp(dir=home)
    you.write_partitions(orders, root)
    said = raised(lambda: you.write_partitions(orders + [('O-0', '2026-03-14 00:00:00', Broken())], root))
    return said, files(root)


case('the disk is full in the middle of the second run', "write_partitions(orders + [('O-0', '2026-03-14 00:00:00', broken)], root)", halfway, (Raises('OSError'), both),
     why='A reader must see the old file or the new one, and never half a file. Write to a temporary file in the same folder, then call `os.replace`.')
case('no orders', 'write_partitions([], root)', lambda: counts(you.write_partitions([], tempfile.mkdtemp(dir=home))), {}, why='No orders, no days.')
# ---- right: A temporary file for each day, then os.replace
# ---- wrong: Open the file of the day and add the rows
import csv
import pathlib


def write_partitions(rows, root):
    written = {}
    for order_id, ts, total in rows:
        day = ts[:10]
        folder = pathlib.Path(root) / f"dt={day}"
        folder.mkdir(parents=True, exist_ok=True)
        with open(folder / "part-0000.csv", "a", newline="") as f:
            csv.writer(f).writerow((order_id, ts, total))
        written[day] = written.get(day, 0) + 1
    return written
# ---- wrong: Write the sorted rows of a day straight to the file
import csv
import pathlib
from collections import defaultdict


def write_partitions(rows, root):
    by_day = defaultdict(list)
    for order_id, ts, total in rows:
        by_day[ts[:10]].append((order_id, ts, total))
    for day, day_rows in by_day.items():
        folder = pathlib.Path(root) / f"dt={day}"
        folder.mkdir(parents=True, exist_ok=True)
        with open(folder / "part-0000.csv", "w", newline="") as f:
            csv.writer(f).writerows(sorted(day_rows))
    return {day: len(day_rows) for day, day_rows in by_day.items()}
# ---- mutant: returns nothing
    return written
# =>
    return None
# ---- mutant: needs a first order
    written = {}
# =>
    written = {min(by_day): 0}
