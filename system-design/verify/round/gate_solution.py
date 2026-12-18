def consume(log, db, broker):
    # The table has no key: say that one order id is one row.
    db.execute("CREATE UNIQUE INDEX IF NOT EXISTS by_id ON sink (order_id)")
    for offset in range(broker.committed, len(log)):
        row = log[offset]
        # Write first. A repeat writes the same row to the same key.
        db.execute("INSERT OR REPLACE INTO sink VALUES (?, ?)", row)
        # Commit after the write, and commit the next offset to read.
        broker.commit(offset + 1)
