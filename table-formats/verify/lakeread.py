"""Reads what Iceberg and Delta Lake write, with plain Python: json, sqlite3, fastavro and pyarrow. PyIceberg and delta-rs are not used here,
so the files that the writers made are read by code that is not the code that wrote them.

Iceberg: the catalog is a SQLite file with one row for each table. The row names a metadata file (JSON). The metadata file names the manifest list of each snapshot
(Avro), a manifest list names manifests (Avro), and a manifest lists data files with their sizes, record counts and bounds.
Delta Lake: a folder _delta_log holds one JSON file for each commit (a line for each action) and, now and then, a checkpoint (Parquet). Replaying the actions in order
gives the live files of a version.
"""
import json
import pathlib
import re
import sqlite3
import struct

import fastavro
import pyarrow.parquet as pq


def avro(path):
    with open(path, 'rb') as fh:
        return list(fastavro.reader(fh))


def read(path):
    """All rows of one Parquet file, as a pyarrow table. The file is read on its own: no folder is searched for partitions."""
    return pq.ParquetFile(str(path)).read()


def rows_in_footer(path):
    return pq.ParquetFile(str(path)).metadata.num_rows


def field_ids(path):
    """{field id: name} that one Parquet file gives to its columns. A file that a plain writer made has no ids, and this returns {}."""
    out = {}
    for f in pq.read_schema(str(path)):
        key = (f.metadata or {}).get(b'PARQUET:field_id')
        if key is not None:
            out[int(key)] = f.name
    return out


class Where:
    """The metadata of Iceberg holds full paths that start with the folder in which the program ran. This turns them into paths inside a copy of that folder."""

    def __init__(self, old, new):
        self.old, self.new = str(old), str(new)

    def __call__(self, uri):
        p = uri[len('file://'):] if uri.startswith('file://') else uri
        return pathlib.Path(self.new + p[len(self.old):]) if p.startswith(self.old) else pathlib.Path(p)


def number(b):
    """A bound of a long column or a timestamp: 8 bytes, little endian, signed."""
    return struct.unpack('<q', b)[0]


def murmur3(data, seed=0):
    """The 32 bit Murmur3 hash that the bucket transform of Iceberg uses."""
    c1, c2, h = 0xcc9e2d51, 0x1b873593, seed
    n = len(data) // 4 * 4
    for (k,) in struct.iter_unpack('<I', data[:n]):
        k = (k * c1) & 0xffffffff
        k = ((k << 15) | (k >> 17)) & 0xffffffff
        h ^= (k * c2) & 0xffffffff
        h = ((h << 13) | (h >> 19)) & 0xffffffff
        h = (h * 5 + 0xe6546b64) & 0xffffffff
    tail, k = data[n:], 0
    for i in range(len(tail) - 1, -1, -1):
        k = (k << 8) | tail[i]
    if tail:
        k = (k * c1) & 0xffffffff
        k = ((k << 15) | (k >> 17)) & 0xffffffff
        h ^= (k * c2) & 0xffffffff
    h ^= len(data)
    h ^= h >> 16
    h = (h * 0x85ebca6b) & 0xffffffff
    h ^= h >> 13
    h = (h * 0xc2b2ae35) & 0xffffffff
    h ^= h >> 16
    return h


def bucket(value, n):
    """bucket[n] of a long: the hash of its 8 bytes, with the sign bit cleared, modulo n."""
    return (murmur3(struct.pack('<q', value)) & 0x7fffffff) % n


class Iceberg:
    """One Iceberg table in a copy of a program folder. `folder` holds catalog.db and warehouse/, `where` maps the full paths of the metadata into the copy."""

    def __init__(self, folder, where, namespace='sales', name='orders'):
        self.folder = pathlib.Path(folder)
        self.where = where
        con = sqlite3.connect(str(self.folder / 'catalog.db'))
        self.pointer, self.previous = con.execute(
            'select metadata_location, previous_metadata_location from iceberg_tables where table_namespace = ? and table_name = ?', (namespace, name)).fetchone()
        con.close()
        self.meta = json.loads(where(self.pointer).read_text())
        self.dir = self.folder / 'warehouse' / namespace / name

    def snapshots(self):
        """The snapshots in the order of their sequence numbers."""
        return [{'id': s['snapshot-id'], 'seq': s['sequence-number'], 'parent': s.get('parent-snapshot-id'), 'op': s['summary']['operation'], 'summary': s['summary'],
                 'list': s['manifest-list']} for s in sorted(self.meta.get('snapshots', []), key=lambda s: s['sequence-number'])]

    def snapshot(self, snapshot_id):
        return [s for s in self.snapshots() if s['id'] == snapshot_id][0]

    def current(self):
        return self.snapshot(self.meta['current-snapshot-id'])

    def manifests(self, snapshot):
        """The records of the manifest list of one snapshot, in the order of the file."""
        return avro(self.where(snapshot['list']))

    def entries(self, manifest):
        return avro(self.where(manifest['manifest_path']))

    def live(self, snapshot):
        """{full path: (data file record, id of the partition spec of its manifest)} for the files that the snapshot lists as added or existing."""
        out = {}
        for m in self.manifests(snapshot):
            for e in self.entries(m):
                if e['status'] != 2:
                    out[e['data_file']['file_path']] = (e['data_file'], m['partition_spec_id'])
        return out

    def rows(self, snapshot):
        """The rows of a snapshot, counted in the Parquet files themselves."""
        return sum(read(self.where(p)).num_rows for p in self.live(snapshot))

    def schema(self, schema_id=None):
        schema_id = self.meta['current-schema-id'] if schema_id is None else schema_id
        return [s for s in self.meta['schemas'] if s['schema-id'] == schema_id][0]

    def referenced(self):
        """Every file that some snapshot lists: its manifest list, its manifests and the data files of its entries that are not deleted."""
        keep = set()
        for s in self.snapshots():
            keep.add(self.where(s['list']))
            for m in self.manifests(s):
                keep.add(self.where(m['manifest_path']))
                for e in self.entries(m):
                    if e['status'] != 2:
                        keep.add(self.where(e['data_file']['file_path']))
        return keep

    def disk(self):
        """The files of the table folder by kind."""
        files = [p for p in self.dir.rglob('*') if p.is_file()]
        return {'data files': sorted(p for p in files if p.suffix == '.parquet'),
                'manifests': sorted(p for p in files if p.suffix == '.avro' and not p.name.startswith('snap-')),
                'manifest lists': sorted(p for p in files if p.name.startswith('snap-')),
                'metadata files': sorted(p for p in files if p.name.endswith('.metadata.json'))}

    def unlisted(self):
        """The data files, manifests and manifest lists on disk that no snapshot lists."""
        keep = self.referenced()
        d = self.disk()
        return sorted(p for kind in ('data files', 'manifests', 'manifest lists') for p in d[kind] if p not in keep)


def bounds(data_file, which='lower_bounds'):
    return {x['key']: x['value'] for x in data_file[which]}


class Delta:
    """One Delta table in a copy of a program folder."""

    def __init__(self, folder):
        self.folder = pathlib.Path(folder)
        self.log = self.folder / '_delta_log'
        self.commits = {int(p.name[:20]): [json.loads(line) for line in p.read_text().splitlines() if line.strip()]
                        for p in self.log.glob('*.json') if re.fullmatch(r'\d{20}\.json', p.name)}
        self.last = max(self.commits)

    def checkpoints(self):
        return sorted(int(p.name[:20]) for p in self.log.glob('*.checkpoint.parquet'))

    def checkpoint(self, version):
        return pq.ParquetFile(str(self.log / ('%020d.checkpoint.parquet' % version))).read()

    def live(self, version, use_checkpoint=True):
        """({path: add action}, version where the replay started: -1 for the first commit) for one version."""
        live, start = {}, -1
        cps = [c for c in self.checkpoints() if c <= version]
        if use_checkpoint and cps:
            start = cps[-1]
            for add in self.checkpoint(start).column('add').to_pylist():
                if add is not None:
                    if isinstance(add.get('partitionValues'), list):          # the checkpoint stores this map as a list of (key, value) pairs
                        add = dict(add, partitionValues=dict(add['partitionValues']))
                    live[add['path']] = add
        for v in range(start + 1, version + 1):
            for action in self.commits[v]:
                if 'add' in action:
                    live[action['add']['path']] = action['add']
                elif 'remove' in action:
                    live.pop(action['remove']['path'], None)
        return live, start

    def stats(self, add):
        return json.loads(add['stats'])

    def rows_by_stats(self, live):
        return sum(self.stats(a)['numRecords'] for a in live.values())

    def rows_in_files(self, live):
        return sum(rows_in_footer(self.folder / p) for p in live)

    def operation(self, version):
        return self.commits[version][0]['commitInfo']['operation']

    def ever_added(self):
        return {a['add']['path'] for actions in self.commits.values() for a in actions if 'add' in a}

    def ever_removed(self):
        return {a['remove']['path'] for actions in self.commits.values() for a in actions if 'remove' in a}

    def data_files(self):
        """The Parquet files of the table folder, not the checkpoints, as paths relative to the folder."""
        return sorted(str(p.relative_to(self.folder)) for p in self.folder.rglob('*.parquet') if '_delta_log' not in p.parts and '_change_data' not in p.parts)

    def accounting(self):
        """For the data files on disk: (live in the last version, removed by a commit, listed by no commit)."""
        live, _ = self.live(self.last)
        on_disk, ever = set(self.data_files()), self.ever_added()
        return len(live), len((ever - set(live)) & on_disk), len(on_disk - ever)

    def disk_counts(self):
        return {'data files': len(self.data_files()), 'log files': len(self.commits), 'checkpoint files': len(self.checkpoints())}

    def kinds(self, version):
        """'1 metaData, 12 add, 4 remove': the actions of one commit by kind, in the order metaData, protocol, add, remove."""
        actions = self.commits[version]
        return ', '.join('%d %s' % (n, k) for k in ('metaData', 'protocol', 'add', 'remove') for n in [len([a for a in actions if k in a])] if n)
