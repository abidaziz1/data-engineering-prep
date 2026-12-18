def consume(log, db, broker):
    # The offset lives in the database, so one transaction holds both steps.
    start = db.execute("SELECT next_offset FROM progress").fetchone()[0]
    for offset in range(start, len(log)):
        row = log[offset]
        db.execute("BEGIN")
        db.execute("INSERT INTO sink VALUES (?, ?)", row)
        db.execute("UPDATE progress SET next_offset = ?", [offset + 1])
        db.execute("COMMIT")
