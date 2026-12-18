import json
import os
import re

COMMIT = re.compile(r'\d{20}\.json')


def read_log(log_dir, version=None):
    # A commit is a file named <version in 20 digits>.json. A checkpoint and
    # _last_checkpoint sit in the same folder and are not commits.
    # A folder has no order, so sort by the version.
    names = [n for n in os.listdir(log_dir) if COMMIT.fullmatch(n)]
    commits = sorted((int(n[:20]), n) for n in names)
    if version is None:
        version = commits[-1][0]

    added, removed, columns = {}, set(), None
    for number, name in commits:
        if number > version:
            break
        with open(os.path.join(log_dir, name)) as f:
            for line in f.read().splitlines():
                action = json.loads(line)
                if 'add' in action:
                    added[action['add']['path']] = action['add']
                elif 'remove' in action:
                    removed.add(action['remove']['path'])
                elif 'metaData' in action:
                    schema = json.loads(action['metaData']['schemaString'])
                    columns = [field['name'] for field in schema['fields']]

    live = {p: a for p, a in added.items() if p not in removed}
    # The statistics are a text inside the add action: parse it first.
    rows = sum(json.loads(a['stats'])['numRecords'] for a in live.values())
    return {'version': version, 'files': sorted(live), 'rows': rows,
            'columns': columns}
