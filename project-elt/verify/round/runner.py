"""Runs run(day, warehouse) of one gate in a process of its own, so that a crash or a clock cannot touch the checker.

usage: runner.py <gate.py> <day> <warehouse>
Prints one line that starts with @@ROUND and holds JSON: what run() returned, what it printed, and the last line of an error if it raised one.
"""
import contextlib
import importlib.util
import io
import json
import pathlib
import sys
import traceback

sys.dont_write_bytecode = True
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent.parent.parent / 'projects' / 'brewline-elt' / 'ingestion'))
gate_path, day, warehouse = sys.argv[1], int(sys.argv[2]), sys.argv[3]
out = io.StringIO()
result = {'returned': None, 'error': None}
try:
    spec = importlib.util.spec_from_file_location('gate', gate_path)
    gate = importlib.util.module_from_spec(spec)
    with contextlib.redirect_stdout(out):
        spec.loader.exec_module(gate)
        returned = gate.run(day, warehouse)
    result['returned'] = returned if returned is None or isinstance(returned, bool) else repr(returned)
except BaseException:
    result['error'] = traceback.format_exc().strip().split('\n')[-1]
result['stdout'] = out.getvalue()
sys.stdout.write('@@ROUND ' + json.dumps(result) + '\n')
