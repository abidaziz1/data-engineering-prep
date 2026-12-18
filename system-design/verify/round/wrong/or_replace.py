def consume(log, db, broker):
    for offset in range(broker.committed, len(log)):
        row = log[offset]
        # Write first. A repeat replaces the row.
        db.execute("INSERT OR REPLACE INTO sink VALUES (?, ?)", row)
        # Commit after the write, and commit the next offset to read.
        broker.commit(offset + 1)
