"""A small warehouse in SQLite. One file, no server."""
import sqlite3


def connect(path='warehouse.db'):
    con = sqlite3.connect(path, isolation_level=None)
    con.execute('CREATE TABLE IF NOT EXISTS orders_clean('
                'order_id TEXT, store TEXT, day TEXT, '
                'amount_cents INTEGER)')
    con.execute('CREATE TABLE IF NOT EXISTS daily_revenue('
                'day TEXT PRIMARY KEY, orders INTEGER, cents INTEGER)')
    return con


def replace_day(con, day, rows):
    """Safe to repeat: the day is deleted and written in one transaction."""
    con.execute('BEGIN')
    con.execute('DELETE FROM orders_clean WHERE day = ?', (day,))
    con.executemany('INSERT INTO orders_clean VALUES (?, ?, ?, ?)',
                    [(r['order_id'], r['store'], r['day'],
                      r['amount_cents']) for r in rows])
    con.execute('COMMIT')


def append_day(con, rows):
    """Not safe to repeat: every call adds the rows again."""
    con.executemany('INSERT INTO orders_clean VALUES (?, ?, ?, ?)',
                    [(r['order_id'], r['store'], r['day'],
                      r['amount_cents']) for r in rows])


def rows_in(con, day):
    return con.execute('SELECT COUNT(*) FROM orders_clean WHERE day = ?',
                       (day,)).fetchone()[0]


def save_revenue(con, day, orders, cents):
    con.execute('INSERT OR REPLACE INTO daily_revenue VALUES (?, ?, ?)',
                (day, orders, cents))
