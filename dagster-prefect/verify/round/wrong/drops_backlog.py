import json


def tick(files, cursor):
    # The cursor lists every name that an earlier tick asked for, as JSON text.
    seen = set(json.loads(cursor)) if cursor else set()
    # A name that ends in .tmp is still being written. Wait for the .json name.
    new = sorted(f for f in files if f.endswith('.json') and f not in seen)
    # At most 3 runs for each tick, so that a big batch does not flood the queue.
    requests = [(f, f) for f in new[:3]]
    return requests, json.dumps(sorted(seen | set(new)))
