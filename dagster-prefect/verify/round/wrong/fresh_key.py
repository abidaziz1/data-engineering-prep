import json
import time


def tick(files, cursor):
    # The cursor lists every name that an earlier tick asked for, as JSON text.
    seen = set(json.loads(cursor)) if cursor else set()
    # A name that ends in .tmp is still being written. Wait for the .json name.
    new = sorted(f for f in files if f.endswith('.json') and f not in seen)
    # Every run key must be unique, so it holds the file name and the time.
    requests = [(f, f + '@' + str(time.time_ns())) for f in new]
    return requests, json.dumps(sorted(seen | set(new)))
