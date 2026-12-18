def consume(log, db, broker):
    # The table has no key: say that one order id is one row.
    db.execute("CREATE UNIQUE INDEX IF NOT EXISTS by_id ON sink (order_id)")
    for offset in range(broker.committed, len(log)):
        row = log[offset]
        # Commit first, then write.
        broker.commit(offset + 1)
        db.execute("INSERT OR REPLACE INTO sink VALUES (?, ?)", row)
