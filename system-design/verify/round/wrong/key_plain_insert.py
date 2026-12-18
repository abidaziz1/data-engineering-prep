def consume(log, db, broker):
    # The table has no key: say that one order id is one row.
    db.execute("CREATE UNIQUE INDEX IF NOT EXISTS by_id ON sink (order_id)")
    for offset in range(broker.committed, len(log)):
        row = log[offset]
        # Write first, then commit the next offset to read.
        db.execute("INSERT INTO sink VALUES (?, ?)", row)
        broker.commit(offset + 1)
