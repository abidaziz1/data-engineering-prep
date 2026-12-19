def tick(files, cursor):
    # The cursor is the set of names that an earlier tick asked for.
    seen = cursor if cursor else set()
    # A name that ends in .tmp is still being written. Wait for the .json name.
    new = sorted(f for f in files if f.endswith('.json') and f not in seen)
    # The file name is the run key: a second request for it starts no second run.
    requests = [(f, f) for f in new]
    return requests, seen | set(new)
