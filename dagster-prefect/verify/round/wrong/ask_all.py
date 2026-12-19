def tick(files, cursor):
    # No memory: ask for every finished file at every tick. The run key stops repeats.
    new = sorted(f for f in files if f.endswith('.json'))
    requests = [(f, f) for f in new]
    return requests, ''
