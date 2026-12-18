#!/usr/bin/env python3
"""Record what real Iceberg tables (PyIceberg with a SQLite catalog) and real Delta tables (delta-rs) do on a local disk, for the table formats course.

The programs of table-formats/verify/project run as they are, each one from its own scratch copy. shop.py makes the Brewline orders by fixed rules: 50 orders a day from
2026-03-01, 12 stores, 25 customers, no random numbers. plain_folder.py shows what goes wrong with a folder of Parquet files. iceberg_tour.py and delta_tour.py create one table in
each format and follow the files from the pointer down to the data. The *_rows, *_evolve, *_health and *_race programs change rows, change the table, look after it and let two
writers meet. adopt.py adopts Parquet files that are already there and moves a table. replay_log.py reads a Delta log by hand and compares it with delta-rs.

Random ids are in the names of files and in the metadata: UUIDs, snapshot ids and times in milliseconds. This recorder replaces each one with a short label (u1, u2, s1, s2, <ms>)
in the order in which it first appears in the output of one program. The folder of the scratch copy is replaced by /work. The programs print their lists in a fixed order, so the
labels are the same on every run, and the verifier checks that.

Not recorded: an object store, a catalog service (REST, Hive, Glue, Nessie, Unity), Spark, Flink, Trino, Snowflake, Databricks, Hudi or any cloud. Nothing is timed.
The lessons say which is which.

Usage:   python table-formats/verify/capture_tf.py [--out table-formats/js/real.js]      (run with an interpreter that has pyiceberg, deltalake, duckdb and fastavro)
Needs:   pip install -r table-formats/verify/requirements.txt. No server, no Docker, no network after the install.
"""
import argparse
import datetime
import importlib.metadata as md
import json
import pathlib
import re
import shutil
import sqlite3
import sys
import tempfile

import fastavro

HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
sys.dont_write_bytecode = True
import tflib                                      # noqa: E402
from tflib import R, T, PROJECT, Labels, num, parts, one, table  # noqa: E402

ap = argparse.ArgumentParser()
ap.add_argument('--out', default=str(HERE.parent / 'js' / 'real.js'))
args = ap.parse_args()

for f in sorted(PROJECT.glob('*.py')):
    R['files'][f.name] = f.read_text()

V = {p: md.version(p) for p in ('pyiceberg', 'pyiceberg-core', 'deltalake', 'pyarrow', 'duckdb', 'fastavro', 'SQLAlchemy')}
R['meta'].update({'pyiceberg': V['pyiceberg'], 'pyiceberg_core': V['pyiceberg-core'], 'deltalake': V['deltalake'], 'pyarrow': V['pyarrow'], 'duckdb': V['duckdb'],
                  'fastavro': V['fastavro'], 'sqlalchemy': V['SQLAlchemy'], 'python': '%d.%d.%d' % sys.version_info[:3], 'recorded_on': datetime.date.today().isoformat(),
                  'note': 'Recorded by table-formats/verify/capture_tf.py. No object store, catalog service, Spark, Trino, Flink, warehouse or cloud service was used.'})
T('tool.versions', 'python --version\nPython %s\n\npip list | grep -E "pyiceberg|deltalake|pyarrow|duckdb|fastavro"\n%s' % (
    R['meta']['python'], '\n'.join('%s %s' % (k, v) for k, v in V.items() if k != 'SQLAlchemy')))

SCRATCH = []


def fresh():
    """A scratch folder with a copy of the programs, for one run."""
    work = pathlib.Path(tempfile.mkdtemp(prefix='tf-record-')).resolve()
    for f in PROJECT.glob('*.py'):
        shutil.copy(f, work / f.name)
    tflib.WORK = work
    SCRATCH.append(work)
    return work


class Run:
    """One program that ran: its labelled output, its scratch folder, and the labels, so that a file read afterwards gets the same labels."""

    def __init__(self, name, key):
        self.work = fresh()
        rc, raw = tflib.program(name, timeout=600)
        assert rc == 0, '%s failed with %d: %s' % (name, rc, raw[-900:])
        self.labels = Labels()
        self.out = self.labels.text(raw)
        self.name = name
        T(key, 'python %s\n%s' % (name, self.out))

    def shown(self, text):
        """Text read from a file of the run: the scratch folder is /work, and the random ids have their labels."""
        return self.labels.text(text.replace(str(self.work), '/work'))

    def path(self, rel):
        return self.work / rel


def pretty(obj):
    return json.dumps(obj, indent=2, ensure_ascii=False)


def plain(v):
    """Avro values as JSON data: bytes as hex text with 0x in front, dates as text, and the maps that Avro stores as lists of key and value records (the bounds, the counts)
    as maps from the id of the column to the value."""
    if isinstance(v, bytes):
        return '0x' + v.hex()
    if isinstance(v, (datetime.date, datetime.datetime)):
        return v.isoformat()
    if isinstance(v, dict):
        return {k: plain(x) for k, x in v.items()}
    if isinstance(v, list):
        if v and all(isinstance(x, dict) and set(x) == {'key', 'value'} for x in v):
            return {str(x['key']): plain(x['value']) for x in v}
        return [plain(x) for x in v]
    return v


def avro(path):
    """The records of an Avro file, ready to show. The length of a manifest is left out: the snapshot ids inside it are numbers of a different size on each run."""
    with open(path, 'rb') as f:
        return [{k: v for k, v in plain(r).items() if k != 'manifest_length'} for r in fastavro.reader(f)]


FIRST = {'commitInfo': ['timestamp', 'operation', 'operationParameters', 'operationMetrics', 'readVersion', 'engineInfo', 'clientVersion', 'txnId'],
         'add': ['path', 'partitionValues', 'size', 'modificationTime', 'dataChange', 'stats'], 'remove': ['path', 'deletionTimestamp', 'dataChange', 'extendedFileMetadata', 'partitionValues', 'size'],
         'metaData': ['id', 'name', 'description', 'format', 'schemaString', 'partitionColumns', 'createdTime', 'configuration'], 'protocol': ['minReaderVersion', 'minWriterVersion'],
         'stats': ['numRecords', 'minValues', 'maxValues', 'nullCount']}


def tidy(v, first=None):
    """The same JSON with the keys in a fixed order (the writers keep some of them in the order of a hash table, which changes from run to run)."""
    if isinstance(v, dict):
        keys = [k for k in (first or []) if k in v] + sorted(k for k in v if k not in (first or []))
        return {k: tidy(v[k], FIRST.get(k) if k == 'stats' else None) for k in keys}
    if isinstance(v, list):
        return [tidy(x) for x in v]
    return v


def file_keys(logdir):
    """For every data file that a commit of this log added: (day, smallest order id, records). The actions of one commit come in another order on each run, and this sorts them."""
    keys = {}
    for f in sorted(pathlib.Path(logdir).glob('*.json')):
        for line in f.read_text().splitlines():
            a = json.loads(line)
            if 'add' in a:
                stats = json.loads(a['add']['stats'])
                keys[a['add']['path']] = (json.dumps(a['add']['partitionValues'], sort_keys=True), stats['minValues']['order_id'], stats['numRecords'])
    return keys


LEFT_OUT = ('sizeOfDataToDelete', 'filesAdded', 'filesRemoved')


def delta_actions(path):
    """One Delta log file as a list of actions, ready to show. The stats and the schema are JSON texts inside the JSON, so they are opened up to be readable.
    The keys are sorted (the first ones as in the Delta protocol) and so are the actions (commitInfo, protocol, metaData, then the files that were added, then the files that were removed).
    Left out or replaced, because they change from run to run: the timings of the writer (execution_time_ms and so on), the sizes of the files that a vacuum or an optimize handled,
    the size of a data file (a merge or a compaction writes its rows in another order each time, so the file has another size), and the predicate of a merge (its parts come in another order)."""
    keys = file_keys(pathlib.Path(path).parent)
    out = []
    for line in pathlib.Path(path).read_text().splitlines():
        a = json.loads(line)
        kind = next(iter(a))
        body = a[kind]
        if kind in ('add', 'remove'):
            body['size'] = '<bytes>'
        if kind == 'add' and isinstance(body.get('stats'), str):
            body['stats'] = json.loads(body['stats'])
        if kind == 'metaData' and isinstance(body.get('schemaString'), str):
            body['schemaString'] = json.loads(body['schemaString'])
        if kind == 'commitInfo':
            body['operationMetrics'] = {k: v for k, v in body.get('operationMetrics', {}).items() if not k.endswith('_ms') and k not in LEFT_OUT}
            body['operationParameters'] = {k: v for k, v in body.get('operationParameters', {}).items() if k != 'predicate' or body.get('operation') != 'MERGE'}
        out.append((kind, body))
    rank = {'commitInfo': 0, 'protocol': 1, 'metaData': 2, 'add': 3, 'remove': 4}
    out.sort(key=lambda kb: (rank[kb[0]], keys[kb[1]['path']] if kb[0] in ('add', 'remove') and kb[1]['path'] in keys else ()))
    return [{kind: tidy(body, FIRST.get(kind))} for kind, body in out]


def raw_lines(path):
    """The log file as it is, one action on each line, the stats still a text. The keys are in the fixed order, and the timings and sizes are left out as above."""
    out = []
    for a in delta_actions(path):
        kind = next(iter(a))
        body = a[kind]
        if kind == 'add' and isinstance(body.get('stats'), dict):
            body['stats'] = json.dumps(body['stats'], separators=(',', ':'))
        if kind == 'metaData' and isinstance(body.get('schemaString'), dict):
            body['schemaString'] = json.dumps(body['schemaString'], separators=(',', ':'))
        out.append(json.dumps(a, separators=(',', ':')))
    return '\n'.join(out)


def rows_of(out, prefix, cols, casts=None):
    """The lines of one kind as a table. casts: one function for each column, or None for text."""
    casts = casts or [None] * len(cols)
    rows = []
    for p in parts(out, prefix):
        assert len(p) == len(cols), (prefix, p, cols)
        rows.append([c(x) if c else x for c, x in zip(casts, p)])
    return table(cols, rows)


def ints(s):
    return [int(x.replace(',', '')) for x in re.findall(r'\d[\d,]*', s)]


# ---- a plain folder --------------------------------------------------------------------------------------------------------------------------------------
r = Run('plain_folder.py', 'plain.run')
out = r.out
half = [num(p[0].split('reader counts')[1]) for p in parts(out, 'half')[:3]]
R['counts']['plain'] = {
    'half': half,
    'half_done': one(out, r'^half: the job is done at (\d+) rows'),
    'in_place_error': one(out, r'^rewrite in place: a reader that arrives halfway fails: (.*)$', str),
    'in_place_after': one(out, r'^rewrite in place: after the write the reader counts (\d+) rows'),
    'beside_between': one(out, r'between the new file and the delete the reader counts (\d+) rows'),
    'per_day': one(out, r'and the day has (\d+)$'),
    'beside_after': one(out, r'after the delete the reader counts (\d+) rows'),
    'rename_error': one(out, r'^rename: a plain read fails: (.*)$', str),
    'rename_sum': one(out, r'the sum of total_cents is (\d+)'),
    'rename_real': one(out, r'the real total is (\d+)'),
    'writers_each': one(out, r'^writers: two jobs wrote (\d+) rows each'),
    'writers_rows': one(out, r'the folder holds (\d+) rows for day 5'),
}
assert R['counts']['plain']['half'] == [50, 100, 150]

# ---- Iceberg: the tour -----------------------------------------------------------------------------------------------------------------------------------
r = Run('iceberg_tour.py', 'ice.tour.run')
out = r.out
R['counts']['ice_tour'] = {
    'data_files': one(out, r'^disk: (\d+) data files$'), 'metadata_files': one(out, r'^disk: (\d+) metadata files$'), 'manifest_lists': one(out, r'^disk: (\d+) manifest lists$'),
    'manifests': one(out, r'^disk: (\d+) manifests$'), 'data_bytes': one(out, r'^disk: the data files hold (\d+) bytes$'),
    'format_version': one(out, r'^metadata: format version (\d+),'), 'columns': one(out, r'format version \d+, (\d+) columns'), 'sequence': one(out, r'sequence number (\d+)$'),
    'pointer': one(out, r'^catalog: sales.orders points to (.*)$', str), 'previous': one(out, r'^catalog: the pointer was (.*) before the last commit$', str),
    'list_names': one(out, r'^manifest list: .* names (\d+) manifests$'), 'current': one(out, r'^metadata: the table is at snapshot (\w+), branch main$', str),
}
R['tables']['ice_tour.columns'] = rows_of(out, 'column', ['id', 'name', 'type', 'required'], [lambda x: int(x.replace('id ', '')), None, None, lambda x: x == 'required'])
R['tables']['ice_tour.specs'] = table(['spec', 'fields'], [[int(p[0]), p[1]] for p in parts(out, 'spec')])
R['tables']['ice_tour.snapshots'] = table(['sequence', 'operation', 'files', 'records', 'total', 'manifest_list'], [
    [int(p[0].replace('sequence ', '')), p[1], ints(p[2])[0], ints(p[3])[0], ints(p[4])[0], p[5]] for p in parts(out, 'snapshot')])
R['tables']['ice_tour.manifests'] = table(['manifest', 'snapshot', 'files', 'rows', 'first_day', 'last_day'], [
    [p[0], p[1].replace('added in snapshot ', ''), ints(p[2])[0], ints(p[3])[0], p[4].split()[1], p[4].split()[3]] for p in parts(out, 'manifest')])
def ice_bounds(p):
    pairs = [(int(a), int(b)) for a, b in re.findall(r'(\d+) to (\d+)', ' | '.join(p[1:4]))]
    at = re.findall(r'ordered_at (.+) to (.+)$', p[4])[0]
    return [p[0]] + [x for pair in pairs for x in pair] + list(at)


R['tables']['ice_tour.bounds'] = table(['day', 'order_min', 'order_max', 'customer_min', 'customer_max', 'store_min', 'store_max', 'at_min', 'at_max'], [ice_bounds(p) for p in parts(out, 'bounds')])
R['tables']['ice_tour.plan'] = table(['filter', 'read', 'total'], [[p[0], ints(p[1])[0], ints(p[1])[1]] for p in parts(out, 'plan')])
R['counts']['ice_tour']['entry'] = {'status': one(out, r'^entry: status (\d+) '), 'file': one(out, r'^entry: status \d+ \(1 means added\) \| (\S+) \|', str), 'records': one(out, r'^entry: status .*\| (\d+) records \|'),
                                    'bytes': one(out, r'^entry: status .*\| (\d+) bytes$')}
# the files themselves
con = sqlite3.connect(r.path('lake/iceberg/catalog.db'))
row = con.execute('select table_namespace, table_name, metadata_location, previous_metadata_location, iceberg_type from iceberg_tables').fetchone()
T('ice.tour.catalog_row', r.shown('table_namespace | table_name | metadata_location | previous_metadata_location\n%s | %s | %s | %s' % (row[0], row[1], row[2], row[3])))
metadata = json.loads(pathlib.Path(row[2].replace('file://', '')).read_text())
T('ice.tour.metadata', r.shown(pretty(metadata)))
current = [s for s in metadata['snapshots'] if s['snapshot-id'] == metadata['current-snapshot-id']][0]
manifest_list = avro(current['manifest-list'].replace('file://', ''))
T('ice.tour.manifest_list', r.shown(pretty(manifest_list)))
first_manifest = sorted(manifest_list, key=lambda m: m['sequence_number'])[0]
T('ice.tour.manifest', r.shown(pretty(avro(first_manifest['manifest_path'].replace('file://', '')))))
table_dir = r.path('lake/iceberg/warehouse/sales/orders')
by_sequence = sorted(metadata['snapshots'], key=lambda s: s['sequence-number'])
tree = ([str(p.relative_to(table_dir)) for p in sorted(table_dir.glob('data/*/*.parquet'), key=lambda p: p.parent.name)]
        + [str(p.relative_to(table_dir)) for p in sorted(table_dir.glob('metadata/*.metadata.json'), key=lambda p: p.name.split('-')[0])]
        + [s['manifest-list'].split('/orders/')[1] for s in by_sequence]
        + [m['manifest_path'].split('/orders/')[1] for m in sorted(manifest_list, key=lambda m: m['sequence_number'])])
assert sorted(tree) == sorted(str(p.relative_to(table_dir)) for p in table_dir.rglob('*') if p.is_file())
R['counts']['ice_tour']['tree_size'] = len(tree)
T('ice.tour.tree', r.shown('\n'.join(tree)))

# ---- Delta: the tour -------------------------------------------------------------------------------------------------------------------------------------
r = Run('delta_tour.py', 'delta.tour.run')
out = r.out
R['counts']['delta_tour'] = {
    'data_files': one(out, r'^disk: (\d+) data files in'), 'folders': one(out, r'^disk: \d+ data files in (\d+) folders$'), 'log_files': one(out, r'^disk: (\d+) log files'),
    'data_bytes': one(out, r'^disk: the data files hold (\d+) bytes$'), 'reader_version': one(out, r'^protocol: readers need version (\d+)'), 'writer_version': one(out, r'writers need version (\d+)$'),
    'partition': one(out, r'^partition columns: (.*)$', str), 'replay_files': one(out, r'^replay: \d+ log files give (\d+) live files'), 'replay_rows': one(out, r'live files and (\d+) rows$'),
    'delta_rs_files': one(out, r'^replay: delta-rs lists (\d+) files'), 'delta_rs_version': one(out, r'files at version (\d+)$'),
}
R['tables']['delta_tour.commits'] = table(['file', 'operation', 'actions', 'rows'], [[p[0], p[1], p[2], ints(p[3])[0]] for p in parts(out, 'commit')])
R['tables']['delta_tour.columns'] = rows_of(out, 'column', ['name', 'type', 'nullable'], [None, None, lambda x: x == 'nullable'])
def delta_bounds(p):
    pairs = [(int(a), int(b)) for i in range(3, 6) for a, b in re.findall(r'from (\d+) to (\d+)', p[i])]
    at = re.findall(r'from (.+) to (.+)$', p[6])[0]
    return [p[0], ints(p[1])[0], ints(p[2])[0]] + [x for pair in pairs for x in pair] + list(at)


R['tables']['delta_tour.files'] = table(['file', 'records', 'bytes', 'order_min', 'order_max', 'customer_min', 'customer_max', 'store_min', 'store_max', 'at_min', 'at_max'], [delta_bounds(p) for p in parts(out, 'file')])
R['tables']['delta_tour.plan'] = table(['filter', 'read', 'total'], [[p[0], ints(p[1])[0], ints(p[1])[1]] for p in parts(out, 'plan')])
log = r.path('lake/delta/orders/_delta_log')
for v in (0, 1):
    T('delta.tour.log%d' % v, r.shown(pretty(delta_actions(log / ('%020d.json' % v)))))
T('delta.tour.log0_raw', r.shown(raw_lines(log / ('%020d.json' % 0))))
tree = sorted(str(p.relative_to(r.path('lake/delta/orders'))) for p in r.path('lake/delta/orders').rglob('*') if p.is_file())
R['counts']['delta_tour']['tree_size'] = len(tree)
T('delta.tour.tree', r.shown('\n'.join(tree)))

# ---- Iceberg: changing rows ------------------------------------------------------------------------------------------------------------------------------
r = Run('iceberg_rows.py', 'ice.rows.run')
out = r.out
R['counts']['ice_rows'] = {
    'time_travel': [ints(p[0])[1] for p in parts(out, 'time travel')],
    'delete': {'rows': one(out, r'^delete: order 5 \| (\d+) rows now'), 'operation': one(out, r'^delete: order 5 .*\| operation (\w+) \|', str),
               'files_deleted': one(out, r'data files deleted (\d+), added \d+ \| records'), 'files_added': one(out, r'data files deleted \d+, added (\d+) \| records'),
               'records_deleted': one(out, r'records deleted (\d+), added \d+$'), 'records_added': one(out, r'records deleted \d+, added (\d+)$'),
               'manifests': one(out, r'^delete: the new snapshot lists (\d+) manifests$')},
    'upsert': {'rows_in': one(out, r'^upsert: (\d+) rows in'), 'updated': one(out, r'\| updated (\d+) \|'), 'inserted': one(out, r'\| inserted (\d+) \|'), 'rows': one(out, r'the table has (\d+) rows$'),
               'snapshots': one(out, r'^upsert: one call made (\d+) snapshots'), 'commits': one(out, r'snapshots in (\d+) commit'),
               'operations': one(out, r'in \d+ commit \| (.*)$', str).split(', '), 'order5_back': 'back in the table' in out},
    'tag': {'sequence': one(out, r'^tag: before-upsert names snapshot with sequence (\d+) and'), 'rows': one(out, r'and reads (\d+) rows$')},
    'rollback': {'rows': one(out, r'^rollback: the table has (\d+) rows'), 'snapshots': one(out, r'still keeps (\d+) snapshots$'), 'order5': one(out, r'order 5 is (\w+),', str)},
    'incremental': one(out, r'^incremental: .* hold (\d+) rows$'),
    'drop_day': {'rows': one(out, r'^drop day: (\d+) rows now'), 'operation': one(out, r'^drop day: .*\| operation (\w+) \|', str),
                 'files_deleted': one(out, r'^drop day: .*data files deleted (\d+), added \d+'), 'files_added': one(out, r'^drop day: .*data files deleted \d+, added (\d+) \|'),
                 'records_deleted': one(out, r'^drop day: .*records deleted (\d+), added \d+$'), 'records_added': one(out, r'^drop day: .*records deleted \d+, added (\d+)$')},
}
R['tables']['ice_rows.entries'] = table(['status', 'day', 'records'], [[p[0], re.search(r'ordered_day=([\d-]+)', p[1]).group(1), ints(p[2])[0]] for p in parts(out, 'entry')])

# ---- Delta: changing rows --------------------------------------------------------------------------------------------------------------------------------
r = Run('delta_rows.py', 'delta.rows.run')
out = r.out
R['counts']['delta_rows'] = {
    'time_travel': [ints(p[0])[1] for p in parts(out, 'time travel')],
    'delete': {'rows': one(out, r'^delete: order 5 \| (\d+) rows now'), 'version': one(out, r'^delete: version (\d+) \|'), 'removes': one(out, r'^delete: version .*removes (\d+) files'),
               'adds': one(out, r'^delete: version .*adds (\d+) files'), 'copied': one(out, r'^delete: version .*copied rows (\d+)'), 'deleted': one(out, r'^delete: version .*deleted rows (\d+)'),
               'remove_keys': one(out, r'^delete: a remove action holds (.*)$', str).split(', '), 'added_records': one(out, r'^delete: the file added holds (\d+) records$')},
    'update': {'in_table': one(out, r'^update: orders 1 to 10 are SHIPPED \| (\d+) of them'), 'version': one(out, r'^update: version (\d+) \|'), 'copied': one(out, r'^update: .*copied rows (\d+)'),
               'updated': one(out, r'^update: .*updated rows (\d+)$')},
    'merge': {'rows_in': one(out, r'^merge: (\d+) rows in'), 'updated': one(out, r'\| updated (\d+) \|'), 'inserted': one(out, r'\| inserted (\d+) \|'), 'rows': one(out, r'the table has (\d+) rows$'),
              'versions': one(out, r'^merge: one call made (\d+) version'), 'operation': one(out, r'^merge: one call made \d+ version \| (\w+)$', str), 'order5_back': 'back in the table' in out},
    'restore': {'version': one(out, r'^restore: version (\d+) \|'), 'rows': one(out, r'^restore: version \d+ \| the table has (\d+) rows'), 'versions': one(out, r'the log has (\d+) versions$'),
                'operation': one(out, r'^restore: (RESTORE)$', str), 'order5': one(out, r'order 5 is (\w+) \|', str)},
    'incremental': {'files': one(out, r'^incremental: .* added (\d+) files'), 'rows': one(out, r'files with (\d+) rows$')},
    'drop_day': {'rows': one(out, r'^drop day: (\d+) rows now'), 'version': one(out, r'^drop day: .*\| version (\d+) \|'), 'removes': one(out, r'^drop day: .*removes (\d+) files'),
                 'adds': one(out, r'^drop day: .*adds (\d+) files'), 'deleted': one(out, r'^drop day: .*deleted rows (\d+)$'), 'file_still_on_disk': 'still on disk' in out},
    'feed': {'changes': one(out, r'^feed: (\d+) changes in'), 'versions': one(out, r'^feed: \d+ changes in (\d+) versions$'), 'inserts': one(out, r'^feed: the first (\d+) changes'),
             'change_files': one(out, r'^feed: (\d+) files are in the change folder$')},
}
R['tables']['delta_rows.changes'] = table(['version', 'type', 'order', 'status'], [[ints(p[0])[0], p[1], ints(p[2])[0], p[3]] for p in parts(out, 'change')])
log = r.path('lake/delta/orders/_delta_log')
for v in (3, 5, 7):
    T('delta.rows.log%d' % v, r.shown(pretty(delta_actions(log / ('%020d.json' % v)))))
cdf = r.path('lake/delta/orders_cdf')
T('delta.rows.cdf_tree', r.shown('\n'.join(sorted(str(p.relative_to(cdf)) for p in cdf.rglob('*') if p.is_file() and (p.parent.name == '_change_data' or p.parent.name == '_delta_log')))))

# ---- Iceberg: changing the table -------------------------------------------------------------------------------------------------------------------------
r = Run('iceberg_evolve.py', 'ice.evolve.run')
out = r.out
R['counts']['ice_evolve'] = {
    'start_schema': one(out, r'^start: schema (\d+) \|'),
    'add': {'schema': one(out, r'^add column: schema (\d+) \|'), 'rows': one(out, r'^add column: (\d+) rows read'), 'nulls': one(out, r'channel is null in (\d+) of them'),
            'files': one(out, r'the same (\d+) files')},
    'rename': {'sum': one(out, r'^rename: the sum of amount_cents over the old files is (\d+)'), 'same_files': 'the same files' in out.split('rename: the sum')[1].split('\n')[0],
               'old_file_name': one(out, r'^rename: the file of day 1 still calls field id 6 (\w+),', str), 'schema_name': one(out, r'and the table schema calls it (\w+)$', str)},
    'append': {'rows': one(out, r'^append: (\d+) rows'), 'nulls': one(out, r'channel is null in (\d+) and filled in'), 'filled': one(out, r'and filled in (\d+)$'),
               'new_file_name': one(out, r'^append: the file of day 4 calls field id 6 (\w+)$', str)},
    'drop_add': {'filled': one(out, r'^drop and add: channel is filled in (\d+) of'), 'rows': one(out, r'^drop and add: channel is filled in \d+ of (\d+) rows')},
    'layout': [{'spec': ints(p[0])[0], 'files': ints(p[1])[0], 'rows': ints(p[2])[0], 'example': p[3].replace('for example ', '')} for p in parts(out, 'layout')],
}
R['tables']['ice_evolve.columns'] = table(['step', 'columns'], [[k, v] for k, v in (
    ('start', one(out, r'^start: schema \d+ \| columns (.*)$', str)), ('add column', one(out, r'^add column: schema \d+ \| columns (.*)$', str)),
    ('rename', one(out, r'^rename: columns (.*)$', str)), ('drop and add', one(out, r'^drop and add: columns (.*)$', str)))])
R['tables']['ice_evolve.specs'] = table(['spec', 'fields'], [[int(p[0]), p[1]] for p in parts(out, 'spec')])
R['tables']['ice_evolve.plan'] = table(['filter', 'read', 'total', 'spec0_read', 'spec0_total', 'spec1_read', 'spec1_total'], [
    [p[0], ints(p[1])[0], ints(p[1])[1], ints(p[2])[1], ints(p[2])[2], ints(p[2])[4], ints(p[2])[5]] for p in parts(out, 'plan')])
assert R['tables']['ice_evolve.plan']['rows'][0][1:] == [6, 12, 4, 4, 2, 8], R['tables']['ice_evolve.plan']
assert (R['counts']['ice_evolve']['rename']['old_file_name'], R['counts']['ice_evolve']['rename']['schema_name'], R['counts']['ice_evolve']['append']['new_file_name']) == ('total_cents', 'amount_cents', 'amount_cents')

# ---- Delta: changing the table ---------------------------------------------------------------------------------------------------------------------------
r = Run('delta_evolve.py', 'delta.evolve.run')
out = r.out
R['counts']['delta_evolve'] = {
    'start': {'version': one(out, r'^start: version (\d+) \|'), 'rows': one(out, r'^start: version \d+ \| (\d+) rows'), 'reader': one(out, r'protocol reader (\d+), writer'), 'writer': one(out, r'protocol reader \d+, writer (\d+)$')},
    'extra_column': one(out, r'^enforce: an extra column \| (.*)$', str), 'bad_text': one(out, r'^enforce: total_cents as text that is no number \| (.*)$', str),
    'enforce_after': {'version': one(out, r'^enforce: the table is still at version (\d+) with'), 'rows': one(out, r'^enforce: the table is still at version \d+ with (\d+) rows$')},
    'merge_schema': {'version': one(out, r'^merge schema: version (\d+) \|'), 'actions': one(out, r'^merge schema: version \d+ \| actions (.*)$', str), 'rows': one(out, r'^merge schema: (\d+) rows'),
                     'nulls': one(out, r'channel is null in (\d+) and'), 'filled': one(out, r'and filled in (\d+)$'), 'old_files_live': 'all still live and untouched' in out},
    'constraint': {'version': one(out, r'^constraint: version (\d+) \|'), 'writer_before': one(out, r'^constraint: .*protocol reader \d+, writer (\d+) before'), 'writer_after': one(out, r'after$|writer (\d+) after', int),
                   'violation': one(out, r'^constraint: a batch with one total of 0 \| (.*)$', str), 'after_version': one(out, r'^constraint: the table is still at version (\d+) with'),
                   'after_rows': one(out, r'^constraint: the table is still at version \d+ with (\d+) rows$')},
    'repartition': {'version': one(out, r'^repartition: version (\d+) \|'), 'partition': one(out, r'partitioned by (\w+) \|', str), 'actions': one(out, r'^repartition: version .* \| ([\d\w ,]+)$', str),
                    'files_before': one(out, r'^repartition: (\d+) files before'), 'files_after': one(out, r'and (\d+) files after'), 'rows': one(out, r'^repartition: \d+ files before .*the table has (\d+) rows$'),
                    'old_version': one(out, r'^repartition: version (\d+) still reads'), 'old_rows': one(out, r'still reads (\d+) rows'), 'on_disk': one(out, r'\| (\d+) data files are on disk$')},
}
R['tables']['delta_evolve.columns'] = table(['step', 'columns'], [['start', one(out, r'^start: version \d+ \| \d+ rows \| columns (.*) \| protocol', str)], ['merge schema', one(out, r'^merge schema: columns (.*)$', str)]])
log = r.path('lake/delta/orders/_delta_log')
T('delta.evolve.log3', r.shown(pretty(delta_actions(log / ('%020d.json' % 3)))))

# ---- Iceberg: a healthy table ----------------------------------------------------------------------------------------------------------------------------
r = Run('iceberg_health.py', 'ice.health.run')
out = r.out


def disk_line(prefix):
    line = one(out, r'^%s: on disk (.*)$' % prefix, str)
    return {k: int(n) for n, k in re.findall(r'(\d+) ([a-z ]+?)(?:,|$)', line)}


R['counts']['ice_health'] = {
    'stream': {'files': one(out, r'^stream: 60 appends \| (\d+) data files'), 'snapshots': one(out, r'^stream: 60 appends .*\| (\d+) snapshots'), 'rows': one(out, r'\| (\d+) rows$'),
               'rows_per_file': one(out, r'^stream: a data file holds (\d+) rows'), 'bytes': one(out, r'together the files hold (\d+) bytes'), 'manifests': one(out, r'^stream: the current snapshot lists (\d+) manifests$'),
               'opens': one(out, r'^stream: a query for the orders of one day opens (\d+) of'), 'of': one(out, r'^stream: a query for the orders of one day opens \d+ of (\d+) files$'), 'disk': disk_line('stream')},
    'rewrite': {'files': one(out, r'^rewrite: the table has (\d+) data files now'), 'snapshots': one(out, r'^rewrite: the snapshots are (\d+) now'), 'last_two': one(out, r'the last two are (.*)$', str).split(' and '),
                'opens': one(out, r'^rewrite: a query for one day opens (\d+) of'), 'disk': disk_line('rewrite'), 'unlisted': one(out, r'\| (\d+) files are listed by no snapshot$'),
                'time_travel': one(out, r'^rewrite: time travel to the snapshot before the rewrite still reads (\d+) rows$')},
    'expire': {'left': one(out, r'^expire: (\d+) snapshot is left'), 'error': one(out, r'^expire: time travel to the first snapshot fails \| (.*)$', str), 'disk': disk_line('expire'),
               'unlisted': one(out, r'^expire: (\d+) files on disk are listed by no snapshot now'), 'unlisted_data': one(out, r'\| (\d+) of them are data files$'),
               'opens': one(out, r'^expire: a query for one day opens (\d+) of'), 'of': one(out, r'^expire: a query for one day opens \d+ of (\d+) files$')},
    'cleanup': {'disk': disk_line('cleanup'), 'rows': one(out, r'^cleanup: the table still reads (\d+) rows'), 'orphans': one(out, r'\| (\d+) orphans left$'),
                'opens': one(out, r'^cleanup: a query for one day opens (\d+) of'), 'of': one(out, r'^cleanup: a query for one day opens \d+ of (\d+) files$')},
    'erase': {'had': one(out, r'^erase: customer 7 had (\d+) orders'), 'operation': one(out, r'the delete made one (\w+) snapshot', str), 'files_deleted': one(out, r'data files deleted (\d+), added \d+ \|'),
              'files_added': one(out, r'data files deleted \d+, added (\d+) \|'), 'records_deleted': one(out, r'records deleted (\d+), added \d+$'), 'records_added': one(out, r'records deleted \d+, added (\d+)$'),
              'rows_after': one(out, r'^erase: the table reads (\d+) rows, '), 'rows_customer': one(out, r'^erase: the table reads \d+ rows, (\d+) of customer 7'),
              'time_travel': one(out, r'^erase: time travel to the snapshot before the delete reads (\d+) orders of customer 7'),
              'disk_rows': one(out, r'^erase: a plain read of the Parquet files finds (\d+) orders of customer 7 in'), 'disk_files': one(out, r'finds \d+ orders of customer 7 in (\d+) files$'),
              'after_cleanup_rows': one(out, r'^erase: after expire and cleanup a plain read of the files finds (\d+) orders'), 'after_cleanup_table': one(out, r'\| the table reads (\d+) rows$'),
              'after_error': one(out, r'^erase: time travel to the snapshot before the delete fails \| (\w+)$', str), 'disk': disk_line('erase')},
}

# ---- Delta: a healthy table ------------------------------------------------------------------------------------------------------------------------------
r = Run('delta_health.py', 'delta.health.run')
out = r.out


def delta_disk(prefix):
    m = re.search(r'^%s: on disk (\d+) data files, (\d+) log files, (\d+) checkpoint files$' % prefix, out, re.M)
    return {'data files': int(m.group(1)), 'log files': int(m.group(2)), 'checkpoint files': int(m.group(3))}


R['counts']['delta_health'] = {
    'stream': {'files': one(out, r'^stream: 60 appends \| (\d+) data files'), 'versions': one(out, r'^stream: 60 appends .*\| (\d+) versions'), 'rows': one(out, r'\| (\d+) rows$'),
               'rows_per_file': one(out, r'^stream: a data file holds (\d+) rows'), 'bytes': one(out, r'together the files hold (\d+) bytes'),
               'opens': one(out, r'^stream: a query for the orders of one day opens (\d+) of'), 'of': one(out, r'^stream: a query for the orders of one day opens \d+ of (\d+) files$'), 'disk': delta_disk('stream')},
    'checkpoint': {'version': one(out, r'^checkpoint: version (\d+) \|'), 'adds': one(out, r'^checkpoint: .*\| (\d+) add,'), 'removes': one(out, r'^checkpoint: .*, (\d+) remove,'), 'metadata': one(out, r'^checkpoint: .*, (\d+) metaData,'),
                   'protocol': one(out, r'^checkpoint: .*, (\d+) protocol \|'), 'kb': one(out, r'^checkpoint: .*the file is about (\d+) KB$'), 'last_checkpoint': one(out, r'^checkpoint: _last_checkpoint says (\d+)$'), 'disk': delta_disk('checkpoint')},
    'compact': {'version': one(out, r'^compact: version (\d+) \|'), 'operation': one(out, r'^compact: version \d+ \| (\w+) \|', str), 'removed': one(out, r'\| (\d+) files removed'), 'added': one(out, r', (\d+) added'),
                'live': one(out, r'the table has (\d+) data files in the log'), 'rows': one(out, r'in the log and (\d+) rows$'), 'remove_data_change': one(out, r'^compact: dataChange is \[(\w+)\] in all \d+ remove', str), 'removes': one(out, r'^compact: dataChange is \[\w+\] in all (\d+) remove'),
                'opens': one(out, r'^compact: a query for one day opens (\d+) of'), 'disk': delta_disk('compact'),
                'time_travel': one(out, r'^compact: time travel to version \d+ still reads (\d+) rows$'), 'time_travel_version': one(out, r'^compact: time travel to version (\d+) still reads'),
                'cp_version': one(out, r'^compact: a second checkpoint at version (\d+) \|'), 'cp_adds': one(out, r'^compact: a second checkpoint .*\| (\d+) add,'), 'cp_removes': one(out, r'^compact: a second checkpoint .*, (\d+) remove,'),
                'cp_kb': one(out, r'^compact: a second checkpoint .*the file is about (\d+) KB$')},
    'vacuum': {'dry_run': one(out, r'^vacuum: a dry run lists (\d+) files'), 'retention': one(out, r'the retention time is (\d+) hours'), 'error': one(out, r'^vacuum: retention of 0 hours \| (.*)$', str),
               'dry_run_off': one(out, r'^vacuum: with the check switched off, a dry run lists (\d+) files'), 'deleted': one(out, r'^vacuum: (\d+) files deleted'), 'commits': one(out, r'the log got the commits (.*)$', str).split(' and '),
               'disk': delta_disk('vacuum'), 'rows': one(out, r'^vacuum: the table reads (\d+) rows'), 'opens': one(out, r'^vacuum: the table reads \d+ rows \| a query for one day opens (\d+) of'),
               'time_travel_error': one(out, r'^vacuum: time travel to version \d+ fails \| (\w+)$', str), 'time_travel_version': one(out, r'^vacuum: time travel to version (\d+) fails')},
    'erase': {'had': one(out, r'^erase: customer 7 had (\d+) orders'), 'operation': one(out, r'^erase: customer 7 had \d+ orders \| (\w+) \|', str), 'files_removed': one(out, r'files removed (\d+), added'),
              'files_added': one(out, r'files removed \d+, added (\d+) \|'), 'rows_deleted': one(out, r'rows deleted (\d+), copied'), 'rows_copied': one(out, r'copied (\d+)$'),
              'rows_after': one(out, r'^erase: the table reads (\d+) rows$'), 'time_travel_version': one(out, r'^erase: time travel to version (\d+) reads'), 'time_travel': one(out, r'^erase: time travel to version \d+ reads (\d+) rows$'),
              'disk_rows': one(out, r'^erase: a plain read of the Parquet files finds (\d+) orders'), 'disk_files': one(out, r'finds \d+ orders of customer 7 in (\d+) files$'),
              'after_vacuum_rows': one(out, r'^erase: after vacuum a plain read of the files finds (\d+) orders'), 'after_vacuum_table': one(out, r'\| the table reads (\d+) rows$'),
              'after_error': one(out, r'^erase: time travel to version \d+ fails \| (\w+)$', str), 'before_vacuum_disk': delta_disk('erase before vacuum'), 'disk': delta_disk('erase')},
}
log = r.path('lake/delta/orders/_delta_log')
T('delta.health.vacuum_log', r.shown('\n'.join(
    '%s: %s' % (f.name, json.dumps({k: v for k, v in delta_actions(f)[0]['commitInfo'].items() if k in ('operation', 'operationParameters', 'operationMetrics')}))
    for f in sorted(log.glob('*.json'))[-3:])))

# ---- Iceberg: two writers --------------------------------------------------------------------------------------------------------------------------------
r = Run('iceberg_race.py', 'ice.race.run')
out = r.out
R['counts']['ice_race'] = {
    'appends': {'rows': one(out, r'^appends: .* the table has (\d+) rows'), 'snapshots': one(out, r'and (\d+) snapshots$'), 'refused': one(out, r'^appends: the second writer was refused (\d+) time'), 'retried': one(out, r'and retried (\d+) time'),
                'message': one(out, r'^appends: .*\| (refused: .*) \| then accepted$', str), 'last_two_files': one(out, r'list (\d+ and \d+) data files$', str), 'unlisted': one(out, r'^appends: files that no snapshot lists \| (.*)$', str)},
    'deletes_other': {'accepted': 'the second delete was accepted after 1 retry' in out, 'rows': one(out, r'^deletes in different files: order 5 is gone and order 75 is gone \| the table has (\d+) rows'),
                      'message': one(out, r'^deletes in different files: the catalog answered the second writer \| (.*) \| then accepted$', str), 'unlisted': one(out, r'^deletes in different files: files that no snapshot lists \| (.*)$', str)},
    'deletes_same': {'error': one(out, r'^deletes in the same file: orders 6 and 7 \| the second delete failed after 1 retry \| (.*)$', str), 'rows': one(out, r'^deletes in the same file: order 6 is gone and order 7 is still there \| the table has (\d+) rows'),
                     'message': one(out, r'^deletes in the same file: the catalog answered the second writer \| (.*)$', str), 'unlisted': one(out, r'^deletes in the same file: files that no snapshot lists \| (.*)$', str)},
    'schema': {'error': one(out, r'^schema: the second change failed \| (.*)$', str), 'columns': one(out, r'^schema: after a reload the same change works \| the columns are (.*)$', str),
               'same_object_failed': one(out, r'^schema: three more tries on the same table object \| (\d+) failed with the same message'), 'object_schema_id': one(out, r'the object still thinks the schema id is (\d+),'),
               'catalog_schema_id': one(out, r'the catalog says (\d+)$')},
    'reader': {'before': one(out, r'^reader: it read (\d+) rows before'), 'after': one(out, r'rows before the commit and (\d+) rows after it'), 'new': one(out, r'a new reader reads (\d+) rows$')},
    'crash': {'message': one(out, r'^crash: (the writer was killed before the commit)$', str), 'rows': one(out, r'^crash: the table reads (\d+) rows, as before'), 'left': one(out, r'the writer left (.*) on disk$', str),
              'unlisted_before': one(out, r'^crash: before it the table reads \d+ rows \| files that no snapshot lists \| (.*)$', str), 'unlisted_after': one(out, r'^crash: files that no snapshot lists now \| (.*)$', str)},
}

# ---- Delta: two writers ----------------------------------------------------------------------------------------------------------------------------------
r = Run('delta_race.py', 'delta.race.run')
out = r.out
R['counts']['delta_race'] = {
    'appends': {'loaded': one(out, r'^appends: both writers loaded version (\d+)'), 'version': one(out, r'the table is at version (\d+) and has'), 'rows': one(out, r'and has (\d+) rows$'), 'log': one(out, r'^appends: the log has the commits (.*)$', str)},
    'deletes_other': {'accepted': 'deletes in different files: orders 5 and 75 | the second delete was accepted' in out, 'rows': one(out, r'^deletes in different files: order 5 is gone and order 75 is gone \| the table has (\d+) rows'),
                      'version': one(out, r'^deletes in different files: .* at version (\d+)$'), 'files': one(out, r'^deletes in different files: data files on disk \| (.*)$', str)},
    'deletes_same': {'error': one(out, r'^deletes in the same file: orders 6 and 7 \| the second delete failed \| (.*)$', str), 'rows': one(out, r'^deletes in the same file: order 6 is gone and order 7 is still there \| the table has (\d+) rows'),
                     'version': one(out, r'^deletes in the same file: .* at version (\d+)$'), 'files': one(out, r'^deletes in the same file: data files on disk \| (.*)$', str)},
    'delete_append': {'accepted': 'the delete was accepted' in out},
    'updates': {'error': one(out, r'^updates: the second update failed \| (.*)$', str), 'files': one(out, r'^updates: data files on disk \| (.*)$', str)},
    'retry': {'version': one(out, r'^retry: after a reload the update works \| version (\d+) \|'), 'log': one(out, r'^retry: .* \| version \d+ \| (.*)$', str)},
    'reader': {'before': one(out, r'^reader: it read (\d+) rows before'), 'after': one(out, r'rows before the commit and (\d+) rows after it'), 'new': one(out, r'a new reader reads (\d+) rows$')},
    'vacuum': {'files_before': one(out, r'^vacuum: data files on disk \| (.*)$', str), 'would_delete': one(out, r'^vacuum: a vacuum with a retention time of 0 hours would delete (\d+) files'),
               'rows': one(out, r'^vacuum: the table still reads (\d+) rows$')},
    'stale': {'tries': one(out, r'^stale handle: (\d+) tries on the same table object'), 'failed': one(out, r'\| (\d+) failed with the same message'), 'object_version': one(out, r'it is at version (\d+), the log'),
              'log_version': one(out, r'the log is at version (\d+)$'), 'left': one(out, r'^stale handle: the refused tries left (\d+) more files'), 'after_reload': one(out, r'^stale handle: after a reload the update works \| version (\d+)$')},
}
assert 'vacuum: data files on disk' in out
steps = [l for l in out.split('\n') if ': data files on disk |' in l]
R['tables']['delta_race.files'] = table(['step', 'live', 'removed', 'never'], [[(l.split(': data files on disk')[0] if k < len(steps) - 1 else 'after vacuum'), *ints(l.split(' | ')[1])[:3]] for k, l in enumerate(steps)])

# ---- adopting files --------------------------------------------------------------------------------------------------------------------------------------
r = Run('adopt.py', 'adopt.run')
out = r.out
R['counts']['adopt'] = {
    'plain_files': one(out, r'^plain: (\d+) files'), 'plain_bytes': one(out, r'^plain: \d+ files, (\d+) bytes'),
    'delta': {'version': one(out, r'^delta: version (\d+) \|'), 'operation': one(out, r'\| operation (\w+) \|', str), 'live': one(out, r'\| (\d+) live files'), 'rows': one(out, r'\| (\d+) rows$'),
              'same_bytes': 'byte for byte the same as before' in out, 'log_files': one(out, r'^delta: the log has (\d+) file'), 'stats': 'statistics from the footers' in out, 'paths': one(out, r'^delta: the add actions list (\w+) paths$', str),
              'opens': one(out, r'^delta: order_id = 75 opens (\d+) of'), 'of': one(out, r'^delta: order_id = 75 opens \d+ of (\d+) files$')},
    'iceberg': {'snapshots': one(out, r'^iceberg: (\d+) snapshot \|'), 'operation': one(out, r'^iceberg: \d+ snapshot \| operation (\w+) \|', str), 'added': one(out, r'added data files (\d+) \|'), 'rows': one(out, r'^iceberg: .*\| (\d+) rows$'),
                'own_files': one(out, r'^iceberg: the table folder holds (\d+) data files of its own'), 'opens': one(out, r'^iceberg: order_id = 75 opens (\d+) of'), 'of': one(out, r'^iceberg: order_id = 75 opens \d+ of (\d+) files$'),
                'no_ids': 'the plain files hold no column ids' in out, 'mapping_entries': one(out, r'the table added a name mapping with (\d+) entries'), 'same_bytes': 'iceberg: the plain files are byte for byte the same as before' in out, 'paths': one(out, r'^iceberg: the manifest lists (\w+) paths$', str)},
    'stray': {'delta_on_disk': one(out, r'^stray: the converted folder holds (\d+) Parquet files'), 'delta_listed': one(out, r'and the log lists (\d+) \|'), 'delta_rows': one(out, r'^stray: the converted folder .*\| the Delta table reads (\d+) rows$'),
              'iceberg_on_disk': one(out, r'^stray: the plain folder holds (\d+) Parquet files'), 'iceberg_listed': one(out, r'and the Iceberg table lists (\d+) \|'), 'iceberg_rows': one(out, r'^stray: the plain folder .*\| the Iceberg table reads (\d+) rows$'),
              'added_snapshots': one(out, r'^stray: add_files for the new file \| (\d+) snapshots'), 'added_listed': one(out, r'^stray: add_files for the new file \| \d+ snapshots \| the table lists (\d+) files'), 'added_rows': one(out, r'^stray: add_files for the new file \| .*\| (\d+) rows$')},
    'delete': {'error': one(out, r'^delete: the Iceberg table does not read \| (\w+):', str), 'where': one(out, r'a data file in (.*) is gone$', str)},
    'move': {'delta_rows': one(out, r'^move: the Delta table reads (\d+) rows'), 'iceberg_error': one(out, r'^move: the Iceberg table does not load \| (.*)$', str), 'catalog_points': one(out, r'^move: the catalog still points to (.*)$', str),
             'edit_loads': 'edit: the catalog row now names the new folder | the table loads' in out, 'edit_error': one(out, r'^edit: the read fails \| (\w+):', str), 'edit_where': one(out, r'^edit: the read fails \| \w+: a file in (.*) is gone$', str)},
}
R['tables']['adopt.listed'] = table(['file', 'records'], [[p[0].replace('the manifest lists ', ''), ints(p[1])[0]] for p in parts(out, 'iceberg') if p[0].startswith('the manifest lists') and len(p) > 1 and 'records' in p[1]])

# ---- reading the Delta log by hand -----------------------------------------------------------------------------------------------------------------------
r = Run('replay_log.py', 'replay.run')
out = r.out
log = r.path('lake/delta/orders/_delta_log')
R['counts']['replay'] = {
    'versions': one(out, r'^history: (\d+) versions'), 'operations': one(out, r'^history: \d+ versions \| (.*)$', str), 'checkpoint': one(out, r'^history: the checkpoint is at version (\d+)$'),
    'compared': one(out, r'^replay: (\d+) versions compared'), 'differences': one(out, r'^replay: \d+ versions compared, (\d+) differences$'),
    'checkpoint_adds': one(out, r'^checkpoint: version 5 holds (\d+) add actions'), 'json_still_there': 'still there' in out,
}
labels = {}
versions = []
files = []
live = {}
for v in range(R['counts']['replay']['versions']):
    actions = delta_actions(log / ('%020d.json' % v))
    adds = sorted((a['add'] for a in actions if 'add' in a), key=lambda a: (a['partitionValues']['ordered_day'], a['stats']['minValues']['order_id']))
    removes = [a['remove']['path'] for a in actions if 'remove' in a]
    for a in adds:
        labels[a['path']] = 'f%d' % (len(labels) + 1)
        files.append([labels[a['path']], r.labels.text(a['path']), a['partitionValues']['ordered_day'], a['stats']['numRecords'], a['stats']['minValues']['order_id'], a['stats']['maxValues']['order_id']])
        live[a['path']] = a['stats']['numRecords']
    for p in removes:
        live.pop(p)
    info = actions[0]['commitInfo']
    versions.append([v, info['operation'], [labels[a['path']] for a in adds], sorted((labels[p] for p in removes), key=lambda f: int(f[1:])),
                     sorted((labels[p] for p in live), key=lambda f: int(f[1:])), sum(live.values())])
R['tables']['replay.files'] = table(['label', 'path', 'day', 'records', 'order_min', 'order_max'], files)
R['tables']['replay.versions'] = table(['version', 'operation', 'adds', 'removes', 'live', 'rows'], versions)
for v in (3, 5, 8):
    T('replay.log%d' % v, r.shown(pretty(delta_actions(log / ('%020d.json' % v)))))

# ---- the orders: the first rows of day 1, and the sizes of the data set ----------------------------------------------------------------------------------
sys.path.insert(0, str(PROJECT))
import shop                                       # noqa: E402  (the program that makes the orders: fixed rules, no random numbers)
R['tables']['shop.head'] = table(['order_id', 'customer_id', 'store_id', 'ordered_at', 'status', 'total_cents'], [
    [o['order_id'], o['customer_id'], o['store_id'], o['ordered_at'].strftime('%Y-%m-%d %H:%M'), o['status'], o['total_cents']] for o in shop.orders(1).slice(0, 6).to_pylist()])
R['counts']['shop'] = {'per_day': shop.PER_DAY, 'days': 7, 'stores': shop.STORES, 'customers': shop.CUSTOMERS, 'first_day': '2026-03-01', 'orders': 7 * shop.PER_DAY,
                       'columns': [f.name for f in shop.SCHEMA]}

# ---- end -------------------------------------------------------------------------------------------------------------------------------------------------
for w in SCRATCH:
    shutil.rmtree(w, ignore_errors=True)
path = tflib.write_real(args.out)
print('wrote %s: %d texts, %d tables, %d groups of counts, %d program files' % (path, len(R['text']), len(R['tables']), len(R['counts']), len(R['files'])))
