#!/usr/bin/env python3
"""Make the nine logs of the coding round with delta-rs, and write what delta-rs says about every version that a case asks for.

Each case is a small Delta table of Brewline orders (verify/project/lakes.py and shop.py) that one or two operations change. The script copies only the _delta_log folder of each table
to cases/<id>/_delta_log, and writes cases/expected.json: for every ask of roundlib.CASES the version, the live files, the number of rows and the columns, as delta-rs reads them.
The data files are not copied, because a replay reads only the log.

The names of the data files hold random ids, so a second run writes other names. The files in cases/ are the ones that js/round.js and the lessons refer to: run this script only to
make a new set, or with --out to check that a new set gives the same answers (verify_round.py does that).

Usage:  python table-formats/verify/round/make_cases.py [--out folder]
Needs:  pip install -r table-formats/verify/requirements.txt   (deltalake and pyarrow). No account, no network.
"""
import argparse
import datetime
import importlib.metadata as md
import json
import pathlib
import shutil
import sys
import tempfile

import pyarrow as pa
from deltalake import DeltaTable, write_deltalake

HERE = pathlib.Path(__file__).resolve().parent
sys.dont_write_bytecode = True
sys.path.insert(0, str(HERE))
sys.path.insert(0, str(HERE.parent / 'project'))
import roundlib as R   # noqa: E402
import lakes           # noqa: E402
import shop            # noqa: E402


def append_day(path, day, **options):
    write_deltalake(path, shop.with_day(shop.orders(day, **options)), partition_by=['ordered_day'], mode='append')


def build_append(path):
    lakes.delta_orders(path=path)


def build_delete(path):
    lakes.delta_orders(path=path).delete('order_id = 5')


def build_overwrite(path):
    lakes.delta_orders(path=path)
    write_deltalake(path, shop.with_day(shop.orders(4)), partition_by=['ordered_day'], mode='overwrite')


def build_restore(path):
    lakes.delta_orders(path=path).delete('order_id = 5')
    DeltaTable(path).restore(2)


def build_compaction(path):
    shutil.rmtree(path, ignore_errors=True)
    for i in range(4):
        append_day(path, 1, first=1 + i * 10, count=10)
    DeltaTable(path).optimize.compact()


def build_evolve(path):
    lakes.delta_orders(path=path)
    batch = shop.with_day(shop.orders(4)).append_column('channel', pa.array(['app'] * shop.PER_DAY))
    write_deltalake(path, batch, partition_by=['ordered_day'], mode='append', schema_mode='merge')


def build_vacuum(path):
    lakes.delta_orders(path=path).delete('order_id = 5')
    DeltaTable(path).vacuum(retention_hours=0, enforce_retention_duration=False, dry_run=False)


def build_checkpoint(path):
    lakes.delta_orders(path=path).delete("ordered_day = '2026-03-03'")
    DeltaTable(path).create_checkpoint()
    append_day(path, 4)


def build_history(path):
    """The table of replay_log.py, the program of mission 3: ten versions, and a checkpoint of version 5."""
    table = lakes.delta_orders(path=path)
    table.delete('order_id = 5')
    DeltaTable(path).update(updates={'status': "'SHIPPED'"}, predicate='order_id <= 10')
    batch = pa.concat_tables([shop.with_day(shop.with_status(shop.orders(1, count=10), set(range(1, 11)), 'PACKED')), shop.with_day(shop.orders(4, count=5))])
    (DeltaTable(path).merge(source=batch, predicate='t.order_id = s.order_id and t.ordered_day = s.ordered_day', source_alias='s', target_alias='t')
     .when_matched_update_all().when_not_matched_insert_all().execute())
    DeltaTable(path).create_checkpoint()
    append_day(path, 1, first=900, count=5)
    append_day(path, 5)
    DeltaTable(path).optimize.compact()
    DeltaTable(path).delete("ordered_day = '2026-03-03'")


BUILD = {case['id']: globals()['build_' + case['id']] for case in R.CASES}


def answer(path, version):
    """What delta-rs says about one version of a table: the version, the live files (relative to the table), the number of rows and the columns."""
    table = DeltaTable(path) if version is None else DeltaTable(path, version=version)
    root = str(pathlib.Path(path).resolve()) + '/'
    uris = [u[len('file://'):] if u.startswith('file://') else u for u in table.file_uris()]
    assert all(u.startswith(root) for u in uris), 'a file is outside the table folder: %s' % uris
    return {'ask': version, 'version': table.version(), 'files': sorted(u[len(root):] for u in uris), 'rows': table.to_pyarrow_dataset().to_table().num_rows,
            'columns': [f.name for f in table.schema().fields]}


def operations(path):
    log = pathlib.Path(path) / '_delta_log'
    return [json.loads((log / ('%020d.json' % v)).read_text().splitlines()[0])['commitInfo']['operation'] for v in range(len(list(log.glob('*.json'))))]


def make(out):
    out = pathlib.Path(out)
    shutil.rmtree(out, ignore_errors=True)
    out.mkdir(parents=True)
    result = {'meta': {'deltalake': md.version('deltalake'), 'pyarrow': md.version('pyarrow'), 'python': '%d.%d.%d' % sys.version_info[:3], 'made_on': datetime.date.today().isoformat(),
                       'note': 'Made by table-formats/verify/round/make_cases.py. The values are what delta-rs reads from the tables that it wrote.'}, 'cases': {}}
    with tempfile.TemporaryDirectory(prefix='round-cases-') as work:
        for case in R.CASES:
            path = str(pathlib.Path(work) / case['id'])
            BUILD[case['id']](path)
            shutil.copytree(pathlib.Path(path) / '_delta_log', out / case['id'] / '_delta_log')
            result['cases'][case['id']] = {'operations': operations(path), 'asks': [answer(path, ask) for ask in case['asks']]}
    (out / 'expected.json').write_text(json.dumps(result, indent=1) + '\n')
    return result


if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('--out', default=str(HERE / 'cases'))
    a = ap.parse_args()
    res = make(a.out)
    for cid, c in res['cases'].items():
        print('%-10s %2d versions | %s' % (cid, len(c['operations']), ' | '.join('%s: version %d, %d files, %d rows, %d columns' % ('newest' if x['ask'] is None else x['ask'], x['version'], len(x['files']), x['rows'], len(x['columns'])) for x in c['asks'])))
    print('wrote %s with deltalake %s' % (a.out, res['meta']['deltalake']))
