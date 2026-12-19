import json


def tick(files, cursor):
    # The cursor lists every name that an earlier tick asked for, as JSON text.
    seen = set(json.loads(cursor)) if cursor else set()
    # Every name in the listing is a file.
    new = sorted(f for f in files if f not in seen)
    # The file name is the run key: a second request for it starts no second run.
    requests = [(f, f) for f in new]
    return requests, json.dumps(sorted(seen | set(new)))
