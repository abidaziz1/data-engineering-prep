"""Runs read_log(log_dir, version) of one replay in a process of its own, for the asks of one case.

usage: runner.py <replay.py> <_delta_log folder> <asc|desc> <asks as JSON>
A folder has no order that code may rely on, so the checker lists it in ascending order on one run and in descending order on the other. The runner changes os.listdir and os.scandir
before it loads the replay, and every other way that Python lists a folder (os.walk, glob, pathlib) ends in one of the two. Prints one line that starts with @@ROUND and holds JSON:
what read_log returned for each ask, or the last line of its error.
"""
import contextlib
import importlib.util
import io
import json
import os
import sys
import traceback

sys.dont_write_bytecode = True
replay_path, log_dir, order, asks = sys.argv[1], sys.argv[2], sys.argv[3], json.loads(sys.argv[4])
REVERSE = order == 'desc'
_listdir, _scandir = os.listdir, os.scandir


class _Scan:
    """What os.scandir returns, with the entries in the order that this run wants."""

    def __init__(self, entries):
        self._it = iter(entries)

    def __iter__(self):
        return self

    def __next__(self):
        return next(self._it)

    def __enter__(self):
        return self

    def __exit__(self, *exc):
        return False

    def close(self):
        pass


def _list(path='.'):
    return sorted(_listdir(path), reverse=REVERSE)


def _scan(path='.'):
    with _scandir(path) as it:
        return _Scan(sorted(it, key=lambda e: e.name, reverse=REVERSE))


os.listdir, os.scandir = _list, _scan


def last_line():
    return traceback.format_exc().strip().split('\n')[-1]


out = io.StringIO()
result = {'error': None, 'results': []}
try:
    spec = importlib.util.spec_from_file_location('replay', replay_path)
    replay = importlib.util.module_from_spec(spec)
    with contextlib.redirect_stdout(out):
        spec.loader.exec_module(replay)
        for ask in asks:
            item = {'ask': ask, 'returned': None, 'error': None}
            try:
                value = replay.read_log(log_dir, ask)
            except BaseException:      # noqa: BLE001
                item['error'] = last_line()
            else:
                try:
                    json.dumps(value)
                    item['returned'] = value
                except (TypeError, ValueError) as e:
                    item['unusable'] = 'it returned something that cannot be written as JSON (%s)' % e
            result['results'].append(item)
except BaseException:      # noqa: BLE001
    result['error'] = last_line()
sys.stdout.write('@@ROUND ' + json.dumps(result) + '\n')
