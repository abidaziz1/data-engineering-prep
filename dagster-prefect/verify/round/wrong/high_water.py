def tick(files, cursor):
    # The cursor is the highest file name that an earlier tick asked for.
    new = sorted(f for f in files if f.endswith('.json') and f > cursor)
    # The file name is the run key: a second request for it starts no second run.
    requests = [(f, f) for f in new]
    return requests, (new[-1] if new else cursor)
