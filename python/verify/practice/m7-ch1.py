# ---- says
`db` comes from `sqlite3.connect(...)`. The tests read the table through a second connection, so they see only what you committed.
# ---- tests
import os
import sqlite3

monday = [('O-1', 1250), ('O-2', 475)]
tuesday = [('O-3', 820), ('O-4', 1990), ('O-5', 3100)]
full = [('O-1', '2026-03-09', 1250), ('O-2', '2026-03-09', 475), ('O-3', '2026-03-10', 820), ('O-4', '2026-03-10', 1990), ('O-5', '2026-03-10', 3100)]
made = []


def shop(*loads):
    """A new database with the loads in it. Gives (the connection of the learner, the results of the loads, a function that reads the table from outside)."""
    path = os.path.join(home, f'shop{len(made)}.db')
    made.append(path)
    db = sqlite3.connect(path)
    db.execute('CREATE TABLE orders (order_id TEXT PRIMARY KEY, day TEXT NOT NULL, total_cents INTEGER NOT NULL)')
    db.commit()
    said = [you.load_day(db, day, rows) for day, rows in loads]

    def table():
        other = sqlite3.connect(path)
        try:
            return other.execute('SELECT order_id, day, total_cents FROM orders ORDER BY day, order_id').fetchall()
        finally:
            other.close()
    return db, said, table


def load(*loads):
    db, said, table = shop(*loads)
    rows = table()
    db.close()
    return said, rows


case('Monday, then Tuesday', "load_day(db, '2026-03-09', monday)\nload_day(db, '2026-03-10', tuesday)", lambda: load(('2026-03-09', monday), ('2026-03-10', tuesday)), ([2, 3], full), page=True,
     why='The function returns the number of rows, and the five rows are in the table. If the table is empty, nothing was committed.', data={'monday': monday, 'tuesday': tuesday})
case('Tuesday runs twice', "load_day(db, '2026-03-10', tuesday)  # two times", lambda: load(('2026-03-09', monday), ('2026-03-10', tuesday), ('2026-03-10', tuesday)), ([2, 3, 3], full), page=True,
     why='A retry must leave the same table. Delete the day first, then insert its rows.')


def fails():
    db, said, table = shop(('2026-03-09', monday), ('2026-03-10', tuesday))
    error = raised(lambda: you.load_day(db, '2026-03-10', [('O-3', 820), ('O-4', None)]))
    rows = table()
    db.close()
    return error, rows


case('a run that fails in the middle', "load_day(db, '2026-03-10', [('O-3', 820), ('O-4', None)])", fails, (Raises('IntegrityError'), full),
     why='The second row breaks a rule of the table. The delete and the inserts belong to one transaction, so that a failure takes both back. The error must leave your function.')
case('a corrected Tuesday with one order less', "load_day(db, '2026-03-10', [('O-3', 920), ('O-4', 1990)])", lambda: load(('2026-03-09', monday), ('2026-03-10', tuesday), ('2026-03-10', [('O-3', 920), ('O-4', 1990)])),
     ([2, 3, 2], [('O-1', '2026-03-09', 1250), ('O-2', '2026-03-09', 475), ('O-3', '2026-03-10', 920), ('O-4', '2026-03-10', 1990)]),
     why='The new file has no O-5, so O-5 must be gone. Monday stays as it was.')
case('a day with no orders', "load_day(db, '2026-03-10', [])", lambda: load(('2026-03-09', monday), ('2026-03-10', tuesday), ('2026-03-10', [])), ([2, 3, 0], full[:2]),
     why='The new file is empty, so the day is empty. Return 0.')
# ---- right: Delete the day and insert its rows, in one transaction
# ---- wrong: Insert each row, or replace the one with the same key
def load_day(db, day, rows):
    with db:
        db.executemany("INSERT OR REPLACE INTO orders (order_id, day, total_cents) VALUES (?, ?, ?)",
                       [(i, day, c) for i, c in rows])
    return len(rows)
# ---- wrong: Delete the day, commit, then insert its rows
def load_day(db, day, rows):
    db.execute("DELETE FROM orders WHERE day = ?", (day,))
    db.commit()
    db.executemany("INSERT INTO orders (order_id, day, total_cents) VALUES (?, ?, ?)",
                   [(i, day, c) for i, c in rows])
    db.commit()
    return len(rows)
# ---- mutant: never commits
        db.execute("COMMIT")
# =>
        pass
# ---- mutant: forgets the delete
        db.execute("DELETE FROM orders WHERE day = ?", (day,))

# =>

