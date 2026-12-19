import json


def tick(files, cursor):
    # The cursor lists every name that an earlier tick asked for, as JSON text.
    seen = set(json.loads(cursor)) if cursor else set()
    # A name that ends in .tmp is still being written. Wait for the .json name.
    new = sorted(f for f in files if f.endswith('.json') and f not in seen)
    # The file name is the run key: a second request for it starts no second run.
    requests = [(f, f) for f in new]
    return requests, json.dumps(sorted(seen | set(new)))
