def consume(log, db, broker):
    for offset in range(broker.committed, len(log)):
        row = log[offset]
        # Write first, then commit the next offset to read.
        db.execute("INSERT INTO sink VALUES (?, ?)", row)
        broker.commit(offset + 1)
