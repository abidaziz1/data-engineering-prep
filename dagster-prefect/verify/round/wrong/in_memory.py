seen = set()


def tick(files, cursor):
    # The names stay in a variable of the module, so the cursor stays empty.
    new = sorted(f for f in files if f.endswith('.json') and f not in seen)
    seen.update(new)
    # The file name is the run key: a second request for it starts no second run.
    requests = [(f, f) for f in new]
    return requests, ''
