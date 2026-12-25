# ---- says
`conn` comes from `sqlite3.connect(...)`. The tests read the table through a second connection, so they see only what you committed.
# ---- tests
import os
import sqlite3

rows = [(f'O-{n}', 'London' if n % 2 else 'Singapore', 100 + n) for n in range(2500)]
made = []


def shop():
    path = os.path.join(home, f'orders{len(made)}.db')
    made.append(path)
    conn = sqlite3.connect(path)
    conn.execute('CREATE TABLE orders (order_id TEXT PRIMARY KEY, store TEXT NOT NULL, total_cents INTEGER NOT NULL)')
    conn.commit()
    return conn, path


def look(path, sql='SELECT count(*), sum(total_cents) FROM orders'):
    other = sqlite3.connect(path)
    try:
        return other.execute(sql).fetchall()
    finally:
        other.close()


def load(*loads):
    conn, path = shop()
    said = [you.upsert_orders(conn, r, **more) for r, more in loads]
    left = look(path)[0]
    conn.close()
    return {'batches': said, 'rows': left[0], 'cents': left[1]}


big = {'batch_size': 1000}
total = sum(r[2] for r in rows)
case('2,500 rows in batches of 1,000', 'upsert_orders(conn, rows, batch_size=1000)', lambda: load((rows, big)), {'batches': [3], 'rows': 2500, 'cents': total}, page=True,
     why='Two full batches and one with 500 rows make 3. If there are 0 rows, nothing was committed.', data={'rows[:3]': rows[:3]})
case('the same rows again', 'upsert_orders(conn, rows, batch_size=1000)  # two times', lambda: load((rows, big), (rows, big)), {'batches': [3, 3], 'rows': 2500, 'cents': total}, page=True,
     why='The second run finds every order in the table. Update it in place of a second insert.')
case('one order with a new total', "upsert_orders(conn, [('O-0', 'Singapore', 9999)])", lambda: load((rows, big), ([('O-0', 'Singapore', 9999)], {})), {'batches': [3, 1], 'rows': 2500, 'cents': total - 100 + 9999}, page=True,
     why='O-0 had 100 cents and has 9,999 now. The number of rows stays the same.')


def broken():
    conn, path = shop()
    error = raised(lambda: you.upsert_orders(conn, rows[:3] + [('O-9000', None, 1)], batch_size=2))
    left = [r[0] for r in look(path, 'SELECT order_id FROM orders ORDER BY order_id')]
    conn.close()
    return error, left


case('a bad row in the second batch of 2', "upsert_orders(conn, rows[:3] + [('O-9000', None, 1)], batch_size=2)", broken, (Raises('IntegrityError'), ['O-0', 'O-1']), page=True,
     why='The first batch is saved. The second one has a good row and a bad row, and it goes back as a whole. One transaction for each batch does that.')
moved = [('O-1', 'Kuala Lumpur', 101)]


def moves():
    conn, path = shop()
    you.upsert_orders(conn, rows[:4])
    you.upsert_orders(conn, moved)
    left = look(path, "SELECT order_id, store, total_cents FROM orders WHERE order_id = 'O-1'")
    conn.close()
    return left


case('an order that moved to another store', "upsert_orders(conn, [('O-1', 'Kuala Lumpur', 101)])", moves, moved, why='Update every column that can change, the store as well as the total.')
case('no rows', 'upsert_orders(conn, [])', lambda: load(([], {})), {'batches': [0], 'rows': 0, 'cents': None}, why='No rows, no batches.')
# ---- right: One upsert and one transaction for each batch
# ---- wrong: Insert each batch in its own transaction
from itertools import batched


def upsert_orders(conn, rows, batch_size=1000):
    n = 0
    for chunk in batched(rows, batch_size):
        with conn:
            conn.executemany("INSERT INTO orders (order_id, store, total_cents) VALUES (?, ?, ?)", chunk)
        n += 1
    return n
# ---- wrong: Upsert the total, in one transaction for each batch
from itertools import batched


def upsert_orders(conn, rows, batch_size=1000):
    sql = ("INSERT INTO orders (order_id, store, total_cents) VALUES (?, ?, ?) "
           "ON CONFLICT (order_id) DO UPDATE SET total_cents = excluded.total_cents")
    n = 0
    for chunk in batched(rows, batch_size):
        with conn:
            conn.executemany(sql, chunk)
        n += 1
    return n
# ---- mutant: returns the number of rows
    return n
# =>
    return len(rows)
# ---- mutant: commits every row
        with conn:
            conn.executemany(sql, chunk)
# =>
        for row in chunk:
            with conn:
                conn.execute(sql, row)
# ---- mutant: None for no rows
    n = 0
# =>
    n = 0 if rows else None
